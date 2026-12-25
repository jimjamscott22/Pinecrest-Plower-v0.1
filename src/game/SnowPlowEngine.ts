import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { ParticleSystem } from './particles';
import { SnowFieldSystem } from './snowField';
import { buildStarryTown, TownWorldRefs } from './townBuilder';
import {
  AabbCollider,
  getBuildingColliders,
  TRUCK_SPAWN,
  WORLD_HALF_SIZE,
} from './townData';
import { applyTruckUpgrades, buildPlowTruck, TruckVisualRefs } from './truckBuilder';
import {
  CareerState,
  FloatingPopup,
  GamePhase,
  getNightConfig,
  HornStyle,
  HudSnapshot,
  NightConfig,
  ShiftSummaryData,
  UpgradeLevels,
} from './types';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onShiftComplete: (summary: ShiftSummaryData) => void;
  onPopup: (popup: FloatingPopup) => void;
  onPhaseChange: (phase: GamePhase) => void;
  onWebglFallback?: () => void;
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class SnowPlowEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly envTexture: THREE.Texture;

  private readonly town: TownWorldRefs;
  private readonly truck: TruckVisualRefs;
  private readonly snowField: SnowFieldSystem;
  private readonly particles: ParticleSystem;
  public readonly audio: SoundEngine;
  private readonly colliders: AabbCollider[];

  private phase: GamePhase = 'title';
  private career: CareerState;
  private nightCfg: NightConfig;

  // Truck kinematic state
  private truckX = TRUCK_SPAWN.x;
  private truckZ = TRUCK_SPAWN.z;
  private truckAngle = TRUCK_SPAWN.rotY;
  private vx = 0;
  private vz = 0;
  private steerAngle = 0;
  private wheelSpin = 0;
  private bodyRoll = 0;
  private bodyPitch = 0;
  private turboFuel = 1.0;
  private isDrifting = false;
  private turboActive = false;

  // Shift & Combo state
  private timeRemaining = 95;
  private lastWarningSec = 16;
  private shiftPlowedCoins = 0;
  private shiftComboCoins = 0;
  private shiftDriftsSmashed = 0;
  private comboMultiplier = 1;
  private comboPoints = 0;
  private comboGraceTimer = 0;
  private comboSnowAccum = 0;
  private highestComboThisShift = 1;
  private hitstopTimer = 0;
  private cameraShake = 0;
  private bumpCooldown = 0;
  private popupCounter = 1;

  // Camera state (true isometric orthographic with smooth exponential damping)
  private wideZoom = false;
  private camFocusX = 0;
  private camFocusZ = 0;
  private camFrustum = 34;
  private titleOrbitAngle = 0.78;
  private readonly isoDir = new THREE.Vector3(1, 0.92, 1).normalize();

  // Input state: separated held vs edge-triggered
  private readonly heldKeys = new Set<string>();
  private hornQueued = false;

  // Loop & timing
  private frameId = 0;
  private lastFrameMs = 0;
  private elapsed = 0;
  private hudEmitAccum = 0;
  private chimneyEmitAccum = 0;
  private disposed = false;

  // Reusable scratch vectors (zero per-frame GC)
  private readonly _projVec = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    initialCareer: CareerState,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.career = initialCareer;
    this.nightCfg = getNightConfig(initialCareer.night);
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareWebGL();
    this.audio = new SoundEngine();

    // 1. Renderer setup following modern PBR & software-WebGL directives
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Context-loss safety listeners
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);

    // 2. Scene, Horizon-Matched Starry Night Fog, and Mandatory RoomEnvironment IBL
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1426);
    this.scene.fog = new THREE.FogExp2(0x0b1426, 0.0068);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envTexture;
    this.scene.environmentIntensity = 0.48; // Balanced moody night metallic reflections
    pmrem.dispose();

    // 3. True Isometric Orthographic Camera
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      (-this.camFrustum * aspect) / 2,
      (this.camFrustum * aspect) / 2,
      this.camFrustum / 2,
      -this.camFrustum / 2,
      1,
      260
    );

    // 4. Balanced Starry Night Lighting Rig (Cool Moonlight Shadow Key + Warm/Cool Hemi Fill)
    const hemi = new THREE.HemisphereLight(0x6d93d6, 0x1b2436, 0.85);
    this.scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xc9dfff, 1.35);
    moonKey.position.set(36, 62, 28);
    moonKey.castShadow = !this.isSoftwareGl;
    moonKey.shadow.mapSize.set(2048, 2048);
    moonKey.shadow.camera.near = 10;
    moonKey.shadow.camera.far = 160;
    const d = 62;
    moonKey.shadow.camera.left = -d;
    moonKey.shadow.camera.right = d;
    moonKey.shadow.camera.top = d;
    moonKey.shadow.camera.bottom = -d;
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.03;
    this.scene.add(moonKey);

    // Subtle warm alpine town bounce rim from the opposite side
    const warmRim = new THREE.DirectionalLight(0xffbe76, 0.35);
    warmRim.position.set(-40, 24, -36);
    this.scene.add(warmRim);

    // 5. Build Starry Town, Real-Time Snow Surface, Classic Red Plow Truck & Particles
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.town = buildStarryTown(maxAniso);
    this.scene.add(this.town.group);

    this.snowField = new SnowFieldSystem(maxAniso);
    this.scene.add(this.snowField.group);

    this.truck = buildPlowTruck(this.isSoftwareGl, maxAniso, initialCareer.upgrades);
    this.scene.add(this.truck.root);

    this.particles = new ParticleSystem();
    this.scene.add(this.particles.group);

    this.colliders = getBuildingColliders();
    this.resetTruckToDepot();
    this.syncCameraImmediate();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind global listeners
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleBlur);

    this.emitHud(true);
    this.lastFrameMs = performance.now();
    this.tick();
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebglFallback?.();
  };

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.updateCameraProjection();
  };

  private updateCameraProjection(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const aspect = w / h;
    this.camera.left = (-this.camFrustum * aspect) / 2;
    this.camera.right = (this.camFrustum * aspect) / 2;
    this.camera.top = this.camFrustum / 2;
    this.camera.bottom = -this.camFrustum / 2;
    this.camera.updateProjectionMatrix();
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight' ||
      e.code === 'Space'
    ) {
      e.preventDefault();
    }

    if (e.code === 'Escape') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (e.code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (e.code === 'KeyZ' && !e.repeat && this.phase === 'playing') {
      this.toggleZoom();
      return;
    }

    if (e.code === 'KeyH' && !e.repeat) {
      if (this.phase === 'playing' || this.phase === 'shop') {
        this.hornQueued = true;
      }
      return;
    }

    this.heldKeys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.heldKeys.clear();
  };

  public syncCareer(career: CareerState): void {
    this.career = career;
    applyTruckUpgrades(this.truck, career.upgrades, this.isSoftwareGl);
    this.emitHud(true);
  }

  public startNight(career: CareerState): void {
    this.audio.unlock();
    this.career = career;
    this.nightCfg = getNightConfig(career.night);
    applyTruckUpgrades(this.truck, career.upgrades, this.isSoftwareGl);

    this.snowField.resetForNight(this.nightCfg.night, this.nightCfg.driftCount);
    this.resetTruckToDepot();

    this.timeRemaining = this.nightCfg.durationSec;
    this.lastWarningSec = 16;
    this.shiftPlowedCoins = 0;
    this.shiftComboCoins = 0;
    this.shiftDriftsSmashed = 0;
    this.comboMultiplier = 1;
    this.comboPoints = 0;
    this.comboGraceTimer = 0;
    this.comboSnowAccum = 0;
    this.highestComboThisShift = 1;
    this.turboFuel = 1.0;
    this.hitstopTimer = 0;
    this.cameraShake = 0;

    this.setPhase('playing');
    this.audio.playHorn(this.career.activeHorn);
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    if (next !== 'playing') {
      this.heldKeys.clear();
      this.audio.updateDrivingAudio(false, 0, 0, false, false);
    }
    if (next === 'shop') {
      this.resetTruckToDepot();
    }
    this.callbacks.onPhaseChange(next);
    this.emitHud(true);
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.emitHud(true);
    return next;
  }

  public toggleZoom(): void {
    this.wideZoom = !this.wideZoom;
    this.emitHud(true);
  }

  public previewHorn(style: HornStyle): void {
    this.audio.playHorn(style);
    this.triggerHornWorldReaction();
  }

  private resetTruckToDepot(): void {
    this.truckX = TRUCK_SPAWN.x;
    this.truckZ = TRUCK_SPAWN.z;
    this.truckAngle = TRUCK_SPAWN.rotY;
    this.vx = 0;
    this.vz = 0;
    this.steerAngle = 0;
    this.bodyRoll = 0;
    this.bodyPitch = 0;
    this.truck.root.position.set(this.truckX, 0, this.truckZ);
    this.truck.root.rotation.set(0, this.truckAngle, 0);
    this.truck.bodyGroup.rotation.set(0, 0, 0);
  }

  private syncCameraImmediate(): void {
    this.camFocusX = 0;
    this.camFocusZ = 4;
    this.camFrustum = 44;
    this.updateCameraProjection();
    this.camera.position.set(
      this.camFocusX + this.isoDir.x * 86,
      this.isoDir.y * 86,
      this.camFocusZ + this.isoDir.z * 86
    );
    this.camera.lookAt(this.camFocusX, 1.2, this.camFocusZ);
  }

  private triggerHornWorldReaction(): void {
    // Make nearby snowmen wobble joyfully and emit sparkle notes above the truck!
    this.particles.emitSparkles(this.truckX, 3.2, this.truckZ, 8, 0xfbbf24);
    for (const sm of this.town.snowmen) {
      if (Math.hypot(sm.x - this.truckX, sm.z - this.truckZ) < 28) {
        sm.wobble = 1.0;
      }
    }
  }

  private spawnWorldPopup(
    worldX: number,
    worldY: number,
    worldZ: number,
    text: string,
    tone: FloatingPopup['tone'],
    subtext?: string
  ): void {
    this._projVec.set(worldX, worldY, worldZ).project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const screenX = (this._projVec.x * 0.5 + 0.5) * w;
    const screenY = (-this._projVec.y * 0.5 + 0.5) * h;
    if (screenX < 20 || screenX > w - 20 || screenY < 20 || screenY > h - 20) return;

    this.callbacks.onPopup({
      id: this.popupCounter++,
      text,
      subtext,
      screenX,
      screenY,
      tone,
    });
  }

  private tick = (): void => {
    if (this.disposed) return;

    const nowMs = performance.now();
    const rawDt = Math.max(0.001, (nowMs - this.lastFrameMs) / 1000);
    this.lastFrameMs = nowMs;
    const dt = Math.min(rawDt, 0.05); // Clamped delta time for rock-solid physics
    this.elapsed += dt;

    // 1. Update Simulation based on phase
    if (this.phase === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      } else {
        this.stepGameplay(dt);
      }
    } else if (this.phase === 'shop' && this.hornQueued) {
      this.hornQueued = false;
      this.audio.playHorn(this.career.activeHorn);
      this.triggerHornWorldReaction();
    }

    // 2. Ambient village animation (beacon spin, clock hands, snowman wobble, chimney smoke, snowfall)
    this.updateAmbientWorld(dt);

    // 3. Smooth damped Isometric Camera
    this.updateCamera(dt);

    // 4. Flush any dirty snow mask pixels once per frame & Render
    this.snowField.flushTextureIfDirty();
    this.renderer.render(this.scene, this.camera);

    // 5. Throttled HUD snapshot push (~15Hz so React never stalls 60fps loop)
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.066) {
      this.hudEmitAccum = 0;
      this.emitHud(false);
    }

    // 6. Frame Scheduling (afterDraw guard on Software WebGL, rAF on GPU)
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepGameplay(dt: number): void {
    const upg: UpgradeLevels = this.career.upgrades;

    // Horn edge trigger
    if (this.hornQueued) {
      this.hornQueued = false;
      this.audio.playHorn(this.career.activeHorn);
      this.triggerHornWorldReaction();
    }

    // Shift timer countdown
    this.timeRemaining = Math.max(0, this.timeRemaining - dt);
    const secCeil = Math.ceil(this.timeRemaining);
    if (secCeil <= 15 && secCeil > 0 && secCeil < this.lastWarningSec) {
      this.lastWarningSec = secCeil;
      this.audio.playShiftWarningTick();
    }

    // Read continuous held driving controls
    const accelInput =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0);
    const steerInput =
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) -
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0);
    const driftHeld = this.heldKeys.has('Space');
    const turboHeld =
      this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight');

    // Upgrade-scaled vehicle specs
    const baseTopSpeed = 14.5 + upg.turboEngine * 1.95; // world units/sec (~52..80 km/h)
    const turboBoostSpeed = 6.2 + upg.turboEngine * 1.1;
    const turboDrainRate = Math.max(0.18, 0.34 - upg.turboEngine * 0.035);
    const turboRegenRate = 0.14 + upg.turboEngine * 0.03;

    // Turbo state
    if (turboHeld && accelInput > 0 && this.turboFuel > 0.04) {
      this.turboActive = true;
      this.turboFuel = Math.max(0, this.turboFuel - turboDrainRate * dt);
    } else {
      this.turboActive = false;
      this.turboFuel = Math.min(1, this.turboFuel + turboRegenRate * dt);
    }

    // Forward & right unit vectors (+Z in local truck space maps to (sin(a), cos(a)))
    const fwdX = Math.sin(this.truckAngle);
    const fwdZ = Math.cos(this.truckAngle);
    const rightX = Math.cos(this.truckAngle);
    const rightZ = -Math.sin(this.truckAngle);

    let fwdSpeed = this.vx * fwdX + this.vz * fwdZ;
    let latSpeed = this.vx * rightX + this.vz * rightZ;

    // Steering & Power-Drift kinematics
    const absFwd = Math.abs(fwdSpeed);
    const canDrift = driftHeld && absFwd > 5.2 && (Math.abs(steerInput) > 0 || Math.abs(latSpeed) > 1.8);
    this.isDrifting = canDrift;

    const targetSteer = steerInput * (canDrift ? 0.56 : 0.42);
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 12, dt);

    const turnRate =
      (canDrift ? 2.85 + upg.driftTires * 0.22 : 2.15 + upg.driftTires * 0.1) *
      Math.min(1, absFwd / 4.2) *
      (fwdSpeed >= -0.2 ? 1 : -1);
    this.truckAngle += steerInput * turnRate * dt;

    // Recompute basis after heading turn
    const nFwdX = Math.sin(this.truckAngle);
    const nFwdZ = Math.cos(this.truckAngle);
    const nRightX = Math.cos(this.truckAngle);
    const nRightZ = -Math.sin(this.truckAngle);

    // Acceleration / Braking
    const maxSpeed = baseTopSpeed + (this.turboActive ? turboBoostSpeed : 0);
    const accelPower = (this.turboActive ? 34 : 22) + upg.turboEngine * 2.5;
    if (accelInput > 0) {
      fwdSpeed += accelPower * dt;
    } else if (accelInput < 0) {
      fwdSpeed -= (fwdSpeed > 0 ? 32 : 16) * dt;
    } else {
      fwdSpeed *= Math.exp(-2.8 * dt);
    }

    // Drift kick adds satisfying rear-end slip angle while keeping momentum lively
    if (canDrift) {
      latSpeed -= steerInput * (7.5 + upg.driftTires * 0.9) * dt;
      // Studded tires keep more forward speed through long sweeping drifts
      const driftDrag = Math.max(0.25, 0.72 - upg.driftTires * 0.1);
      fwdSpeed *= Math.exp(-driftDrag * dt);
    }

    // Lateral grip (tight grip normally, smooth slide while drifting)
    const latGrip = canDrift ? Math.max(2.1, 2.9 - upg.driftTires * 0.12) : 8.8;
    latSpeed *= Math.exp(-latGrip * dt);

    fwdSpeed = THREE.MathUtils.clamp(fwdSpeed, -8.5, maxSpeed);
    latSpeed = THREE.MathUtils.clamp(latSpeed, -11.5, 11.5);

    this.vx = nFwdX * fwdSpeed + nRightX * latSpeed;
    this.vz = nFwdZ * fwdSpeed + nRightZ * latSpeed;

    // Integrate truck position & resolve building/boundary collisions
    this.truckX += this.vx * dt;
    this.truckZ += this.vz * dt;
    this.resolveCollisions(dt);

    // Update 3D Truck transform, steering wheels, suspension roll/pitch, and turbo flames
    this.truck.root.position.set(this.truckX, 0, this.truckZ);
    this.truck.root.rotation.y = this.truckAngle;

    this.wheelSpin += fwdSpeed * dt * 1.75;
    for (const pivot of this.truck.wheelPivotsFront) {
      pivot.rotation.y = this.steerAngle;
    }
    for (const wheel of this.truck.wheelMeshes) {
      wheel.rotation.x = this.wheelSpin;
    }

    const targetRoll = -steerInput * Math.min(1, absFwd / 12) * (canDrift ? 0.12 : 0.065);
    const targetPitch = (this.turboActive ? -0.055 : accelInput * -0.025);
    this.bodyRoll = THREE.MathUtils.damp(this.bodyRoll, targetRoll, 10, dt);
    this.bodyPitch = THREE.MathUtils.damp(this.bodyPitch, targetPitch, 9, dt);
    this.truck.bodyGroup.rotation.z = this.bodyRoll;
    this.truck.bodyGroup.rotation.x = this.bodyPitch;

    for (const flame of this.truck.turboFlames) {
      flame.visible = this.turboActive;
      if (this.turboActive) {
        const flicker = 0.8 + Math.random() * 0.55;
        flame.scale.set(1, flicker, 1);
      }
    }

    // Sweep road snow under the front curved plow blade!
    const bladeCenterDist = 3.1;
    const bladeCX = this.truckX + nFwdX * bladeCenterDist;
    const bladeCZ = this.truckZ + nFwdZ * bladeCenterDist;
    const halfW = this.truck.bladeHalfWidth;

    const leftX = bladeCX - nRightX * halfW;
    const leftZ = bladeCZ - nRightZ * halfW;
    const rightTipX = bladeCX + nRightX * halfW;
    const rightTipZ = bladeCZ + nRightZ * halfW;
    const bermOutX = bladeCX + nRightX * (halfW + 0.55);
    const bermOutZ = bladeCZ + nRightZ * (halfW + 0.55);

    const plowRes = this.snowField.plowLine(
      leftX,
      leftZ,
      rightTipX,
      rightTipZ,
      0.72,
      bermOutX,
      bermOutZ
    );

    // Check 3D Sculpted Packed Snowdrift collisions at the blade
    this.checkPackedDrifts(bladeCX, bladeCZ, nFwdX, nFwdZ, absFwd, dt);

    // Coin & Drift Combo rewards from newly plowed snow
    const hornCoinBonus = 1 + upg.airHorn * 0.12;
    const speedMag = Math.hypot(this.vx, this.vz);
    if (plowRes.cellsCleared > 0) {
      const baseCoins = plowRes.cellsCleared * 0.24 * this.nightCfg.coinMultiplier * hornCoinBonus;
      this.shiftPlowedCoins += baseCoins;

      // Directional snow spray flying off the angled right side of the plow blade
      const sprayCount = Math.min(7, 1 + Math.floor(plowRes.cellsCleared * 0.45));
      this.particles.emitSnowSpray(
        bladeCX + nRightX * (halfW * 0.45),
        bladeCZ + nRightZ * (halfW * 0.45),
        nRightX * 0.85 + nFwdX * 0.45,
        nRightZ * 0.85 + nFwdZ * 0.45,
        speedMag,
        sprayCount,
        upg.heatedBlade > 0
      );

      // Drift Combo charging while plowing fresh snow during a drift (or chained drift window!)
      if (this.isDrifting || this.comboGraceTimer > 0) {
        const comboRate = 1 + upg.driftTires * 0.22;
        this.comboSnowAccum += plowRes.cellsCleared * comboRate;
        this.comboPoints += plowRes.cellsCleared * 1.45 * this.comboMultiplier * hornCoinBonus;
        this.comboGraceTimer = 2.0; // Generous 2-second grace window to link corners!

        const maxMult = 4 + upg.driftTires;
        const nextMult = Math.min(maxMult, 1 + Math.floor(this.comboSnowAccum / 34));
        if (nextMult > this.comboMultiplier) {
          this.comboMultiplier = nextMult;
          if (nextMult > this.highestComboThisShift) {
            this.highestComboThisShift = nextMult;
          }
          this.audio.playComboTick(this.comboMultiplier);
          this.particles.emitSparkles(this.truckX, 2.5, this.truckZ, 6, 0xf5a524);
        }
      }
    }

    // Drift tire snow kick-up
    if (this.isDrifting && Math.random() < 0.65) {
      const rearX = this.truckX - nFwdX * 1.65;
      const rearZ = this.truckZ - nFwdZ * 1.65;
      this.particles.emitSnowSpray(rearX, rearZ, -nFwdX, -nFwdZ, speedMag * 0.45, 2, false);
    }

    // Combo grace countdown & banking
    if (this.comboGraceTimer > 0) {
      this.comboGraceTimer -= dt;
      if (this.comboGraceTimer <= 0) {
        this.bankCurrentCombo();
      }
    }

    // Gentle snow re-dusting on Night 3+
    this.snowField.applyGentleSnowfall(dt, this.nightCfg.refillRate);

    // Update continuous Web Audio engine + snow scraping noise
    const snowRateNorm = Math.min(1, plowRes.cellsCleared / 10);
    this.audio.updateDrivingAudio(
      true,
      Math.min(1, speedMag / maxSpeed),
      snowRateNorm,
      this.isDrifting,
      this.turboActive
    );

    // Check Shift End conditions (timer hit 0 OR town reaches 99% full clear!)
    const clearedPct = this.snowField.getClearedPercent();
    if (this.timeRemaining <= 0 || clearedPct >= 99.0) {
      this.finishShift(clearedPct >= 99.0);
    }
  }

  private bankCurrentCombo(): void {
    if (this.comboPoints >= 14 && this.comboMultiplier >= 2) {
      const banked = Math.round(this.comboPoints * 0.42);
      this.shiftComboCoins += banked;
      this.audio.playComboBank(this.comboMultiplier);
      this.particles.emitSparkles(this.truckX, 2.6, this.truckZ, 12, 0xfbbf24);
      this.spawnWorldPopup(
        this.truckX,
        3.1,
        this.truckZ,
        `+${banked}`,
        'amber',
        `x${this.comboMultiplier} DRIFT`
      );
    }
    this.comboMultiplier = 1;
    this.comboPoints = 0;
    this.comboSnowAccum = 0;
    this.comboGraceTimer = 0;
  }

  private checkPackedDrifts(
    bladeCX: number,
    bladeCZ: number,
    fwdX: number,
    fwdZ: number,
    speed: number,
    dt: number
  ): void {
    const upg = this.career.upgrades;
    const hitRadius = this.truck.bladeHalfWidth * 0.72 + 1.4;
    const heatedBonus = 1 + upg.heatedBlade * 0.75;

    for (const drift of this.snowField.drifts) {
      if (drift.cleared) continue;
      const dist = Math.hypot(drift.x - bladeCX, drift.z - bladeCZ);
      if (dist > hitRadius) continue;

      // Ramming power depends on speed, turbo, and Heated Blade upgrade
      const power =
        (speed * 0.14 + (this.turboActive ? 2.4 : 0) + (this.isDrifting ? 0.65 : 0)) *
        heatedBonus;
      drift.hp -= Math.max(0.75, power) * dt * 4.5;

      // Shrink mound visually as it melts/breaks
      const scale = Math.max(0.28, drift.hp / drift.maxHp);
      drift.mesh.scale.setScalar(scale);

      // Slow truck slightly on thick snowdrifts unless Turbo or Heated Blade Lv 2+ is active
      const dragResist = Math.max(0.05, 1 - upg.heatedBlade * 0.32 - (this.turboActive ? 0.55 : 0));
      this.vx *= Math.exp(-dragResist * 5.2 * dt);
      this.vz *= Math.exp(-dragResist * 5.2 * dt);

      if (drift.hp <= 0) {
        drift.cleared = true;
        drift.mesh.visible = false;
        this.shiftDriftsSmashed++;

        // Clear road snow footprint beneath the smashed drift
        this.snowField.plowLine(
          drift.x - 1.6,
          drift.z,
          drift.x + 1.6,
          drift.z,
          2.1,
          drift.x + fwdX * 2,
          drift.z + fwdZ * 2
        );

        const reward = Math.round(
          (24 + this.nightCfg.night * 4) * (1 + upg.airHorn * 0.12)
        );
        this.shiftComboCoins += reward;

        // Extend active combo generously when smashing a snowdrift!
        this.comboPoints += reward * 1.2;
        this.comboGraceTimer = Math.max(this.comboGraceTimer, 2.2);

        this.particles.emitDriftSmash(drift.x, drift.z, upg.heatedBlade > 0);
        this.audio.playDriftSmash(upg.heatedBlade > 0);

        // Tactile impact hitstop (40ms) & decaying camera shake
        this.hitstopTimer = 0.04;
        this.cameraShake = 0.72;
        this.spawnWorldPopup(
          drift.x,
          2.2,
          drift.z,
          `+${reward}`,
          upg.heatedBlade > 0 ? 'ember' : 'ice',
          upg.heatedBlade > 0 ? 'MELTED' : 'DRIFT SMASH'
        );
      }
    }
  }

  private resolveCollisions(dt: number): void {
    this.bumpCooldown = Math.max(0, this.bumpCooldown - dt);
    const truckRadius = 1.68;

    // 1. Keep truck within the natural village road/yard perimeter
    const bound = WORLD_HALF_SIZE - 2.4;
    if (this.truckX < -bound) {
      this.truckX = -bound;
      this.vx = Math.abs(this.vx) * 0.3;
    } else if (this.truckX > bound) {
      this.truckX = bound;
      this.vx = -Math.abs(this.vx) * 0.3;
    }
    if (this.truckZ < -bound) {
      this.truckZ = -bound;
      this.vz = Math.abs(this.vz) * 0.3;
    } else if (this.truckZ > bound) {
      this.truckZ = bound;
      this.vz = -Math.abs(this.vz) * 0.3;
    }

    // 2. Smooth circle-vs-AABB slide collision against village buildings & Clock Tower
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      const closestX = Math.max(c.minX, Math.min(this.truckX, c.maxX));
      const closestZ = Math.max(c.minZ, Math.min(this.truckZ, c.maxZ));
      const dx = this.truckX - closestX;
      const dz = this.truckZ - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < truckRadius * truckRadius && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = truckRadius - dist;
        this.truckX += nx * overlap;
        this.truckZ += nz * overlap;

        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          if (vn < -4.5 && this.bumpCooldown <= 0) {
            this.audio.playBump();
            this.cameraShake = Math.max(this.cameraShake, 0.35);
            this.bumpCooldown = 0.25;
          }
          this.vx -= 1.35 * vn * nx;
          this.vz -= 1.35 * vn * nz;
          this.vx *= 0.78;
          this.vz *= 0.78;
        }
      }
    }

    // 3. Playful snowmen wobble if truck brushes close to them
    for (const sm of this.town.snowmen) {
      const dist = Math.hypot(this.truckX - sm.x, this.truckZ - sm.z);
      if (dist < 2.2) {
        sm.wobble = 1.0;
      }
    }
  }

  private finishShift(perfectClear: boolean): void {
    // Bank any remaining active combo before closing the shift
    this.bankCurrentCombo();
    this.audio.updateDrivingAudio(false, 0, 0, false, false);

    const clearedPercent = Math.round(this.snowField.getClearedPercent() * 10) / 10;
    const passed = clearedPercent >= this.nightCfg.quotaPercent;

    const plowedCoins = Math.round(this.shiftPlowedCoins);
    const comboCoins = Math.round(this.shiftComboCoins);
    const quotaBonusCoins = passed ? Math.round(65 + this.nightCfg.night * 22) : 0;
    const timeBonusCoins = perfectClear ? Math.round(this.timeRemaining * 3.2) : 0;
    const totalEarnedCoins = plowedCoins + comboCoins + quotaBonusCoins + timeBonusCoins;

    this.audio.playShiftEnd(passed);
    this.setPhase(passed ? 'summary' : 'gameover');

    this.callbacks.onShiftComplete({
      night: this.nightCfg.night,
      nightTitle: this.nightCfg.title,
      passed,
      clearedPercent,
      quotaPercent: Math.round(this.nightCfg.quotaPercent),
      timeBonusCoins,
      quotaBonusCoins,
      plowedCoins,
      comboCoins,
      totalEarnedCoins,
      highestCombo: this.highestComboThisShift,
      driftsSmashed: this.shiftDriftsSmashed,
      perfectClear,
    });
  }

  private updateAmbientWorld(dt: number): void {
    // Spinning amber roof beacon
    this.truck.beaconSpinner.rotation.y += dt * 5.8;
    this.truck.beaconLight.intensity = 2.4 + Math.sin(this.elapsed * 9.0) * 0.75;

    // Gentle town clock movement
    if (this.town.clockHands) {
      this.town.clockHands.minute.rotation.z = -this.elapsed * 0.25;
      this.town.clockHands.hour.rotation.z = -this.elapsed * 0.025;
    }

    // Playful snowman wobbles
    for (const sm of this.town.snowmen) {
      if (sm.wobble > 0.005) {
        sm.wobble = Math.max(0, sm.wobble - dt * 1.35);
        sm.wobblePhase += dt * 15;
        sm.group.rotation.z = Math.sin(sm.wobblePhase) * sm.wobble * 0.28;
      } else {
        sm.group.rotation.z = 0;
      }
    }

    // Cozy rising chimney smoke puffs from cabin chimneys
    this.chimneyEmitAccum += dt;
    if (this.chimneyEmitAccum >= 0.42 && this.town.chimneyTops.length > 0) {
      this.chimneyEmitAccum = 0;
      const chim =
        this.town.chimneyTops[Math.floor(Math.random() * this.town.chimneyTops.length)];
      this.particles.emitChimneyPuff(chim);
    }

    // Update pooled snow spray, sparkles, and ambient snowfall curtain
    this.particles.update(
      dt,
      this.elapsed,
      this.camFocusX,
      this.camFocusZ,
      this.nightCfg.snowfallIntensity
    );
  }

  private updateCamera(dt: number): void {
    let targetX = this.truckX;
    let targetZ = this.truckZ;
    let targetFrustum = this.wideZoom ? 44 : 29;
    let orbitX = this.isoDir.x;
    let orbitY = this.isoDir.y;
    let orbitZ = this.isoDir.z;

    if (this.phase === 'title') {
      // Atmospheric slow isometric diorama glide over the glowing snowy village
      this.titleOrbitAngle += dt * 0.085;
      targetX = Math.cos(this.titleOrbitAngle) * 8;
      targetZ = Math.sin(this.titleOrbitAngle) * 8;
      targetFrustum = 44;
      orbitX = Math.cos(this.titleOrbitAngle) * 0.72;
      orbitY = 0.65;
      orbitZ = Math.sin(this.titleOrbitAngle) * 0.72;
    } else if (this.phase === 'shop') {
      // Close spotlight isometric showcase on the red plow truck outside the garage!
      targetX = this.truckX + 1.8;
      targetZ = this.truckZ + 0.5;
      targetFrustum = 14.5;
      orbitX = 0.74;
      orbitY = 0.52;
      orbitZ = 0.74;
    } else if (this.phase === 'playing') {
      // Dynamic look-ahead in velocity direction + subtle turbo zoom relief
      targetX = this.truckX + this.vx * 0.32;
      targetZ = this.truckZ + this.vz * 0.32;
      targetFrustum = (this.wideZoom ? 44 : 29) + (this.turboActive ? 3.2 : 0);
    }

    this.camFocusX = THREE.MathUtils.damp(this.camFocusX, targetX, 5.2, dt);
    this.camFocusZ = THREE.MathUtils.damp(this.camFocusZ, targetZ, 5.2, dt);

    const prevFrustum = this.camFrustum;
    this.camFrustum = THREE.MathUtils.damp(this.camFrustum, targetFrustum, 4.5, dt);
    if (Math.abs(this.camFrustum - prevFrustum) > 0.01) {
      this.updateCameraProjection();
    }

    // Decaying camera shake
    let shakeX = 0;
    let shakeZ = 0;
    if (this.cameraShake > 0.01) {
      this.cameraShake *= Math.exp(-10 * dt);
      shakeX = (Math.random() - 0.5) * this.cameraShake * 1.4;
      shakeZ = (Math.random() - 0.5) * this.cameraShake * 1.4;
    }

    const camDist = 86;
    const len = Math.hypot(orbitX, orbitY, orbitZ) || 1;
    this.camera.position.set(
      this.camFocusX + (orbitX / len) * camDist + shakeX,
      (orbitY / len) * camDist,
      this.camFocusZ + (orbitZ / len) * camDist + shakeZ
    );
    this.camera.lookAt(this.camFocusX + shakeX * 0.4, 1.1, this.camFocusZ + shakeZ * 0.4);
  }

  private emitHud(force: boolean): void {
    if (!force && this.phase === 'title') return;
    const speedMs = Math.hypot(this.vx, this.vz);
    const totalShiftCoins = Math.round(this.shiftPlowedCoins + this.shiftComboCoins);
    this.callbacks.onHudUpdate({
      phase: this.phase,
      night: this.nightCfg.night,
      nightTitle: this.nightCfg.title,
      timeRemaining: this.timeRemaining,
      durationSec: this.nightCfg.durationSec,
      clearedPercent: this.snowField.getClearedPercent(),
      quotaPercent: Math.round(this.nightCfg.quotaPercent),
      coins: this.career.coins + (this.phase === 'playing' || this.phase === 'paused' ? totalShiftCoins : 0),
      shiftCoins: totalShiftCoins,
      speedKmh: Math.round(speedMs * 3.6),
      turboFuel: this.turboFuel,
      turboActive: this.turboActive,
      isDrifting: this.isDrifting,
      comboMultiplier: this.comboMultiplier,
      comboPoints: Math.round(this.comboPoints * 0.42),
      comboTimerRatio: Math.max(0, Math.min(1, this.comboGraceTimer / 2.0)),
      driftsRemaining: this.snowField.getRemainingDriftsCount(),
      driftsTotal: this.snowField.drifts.length,
      wideZoom: this.wideZoom,
      muted: this.audio.isMuted(),
      heatedBladeActive: this.career.upgrades.heatedBlade > 0,
      activeHorn: this.career.activeHorn,
      hornLevel: this.career.upgrades.airHorn,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.audio.dispose();
    this.town.dispose();
    this.truck.dispose();
    this.snowField.dispose();
    this.particles.dispose();
    this.envTexture.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
