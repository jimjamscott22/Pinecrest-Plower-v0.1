import * as THREE from 'three';

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  r: number;
  g: number;
  b: number;
}

const MAX_BURST_PARTICLES = 360;
const SNOWFALL_COUNT = 520;

export class ParticleSystem {
  public readonly group = new THREE.Group();

  private readonly slots: ParticleSlot[] = [];
  private cursor = 0;
  private readonly instanced: THREE.InstancedMesh;
  private readonly burstGeo: THREE.BufferGeometry;
  private readonly burstMat: THREE.MeshBasicMaterial;

  // Ambient falling winter snow points
  private readonly snowfallPoints: THREE.Points;
  private readonly snowfallGeo: THREE.BufferGeometry;
  private readonly snowfallMat: THREE.PointsMaterial;
  private readonly snowfallPos: Float32Array;
  private readonly snowfallDrift: Float32Array;

  private readonly _dummy = new THREE.Object3D();
  private readonly _color = new THREE.Color();

  constructor() {
    this.burstGeo = new THREE.DodecahedronGeometry(0.22, 0);
    this.burstMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.instanced = new THREE.InstancedMesh(
      this.burstGeo,
      this.burstMat,
      MAX_BURST_PARTICLES
    );
    this.instanced.frustumCulled = false;

    for (let i = 0; i < MAX_BURST_PARTICLES; i++) {
      this.slots.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        size: 0,
        gravity: 9.8,
        r: 1,
        g: 1,
        b: 1,
      });
      this._dummy.position.set(0, -50, 0);
      this._dummy.scale.setScalar(0.001);
      this._dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this._dummy.matrix);
      this.instanced.setColorAt(i, this._color.setRGB(1, 1, 1));
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.group.add(this.instanced);

    // Ambient falling snow curtain around the camera focus area
    this.snowfallPos = new Float32Array(SNOWFALL_COUNT * 3);
    this.snowfallDrift = new Float32Array(SNOWFALL_COUNT);
    for (let i = 0; i < SNOWFALL_COUNT; i++) {
      this.snowfallPos[i * 3] = (Math.random() - 0.5) * 95;
      this.snowfallPos[i * 3 + 1] = Math.random() * 28;
      this.snowfallPos[i * 3 + 2] = (Math.random() - 0.5) * 95;
      this.snowfallDrift[i] = Math.random() * Math.PI * 2;
    }

    this.snowfallGeo = new THREE.BufferGeometry();
    this.snowfallGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.snowfallPos, 3)
    );
    this.snowfallMat = new THREE.PointsMaterial({
      color: 0xeaf4ff,
      size: 2.3,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    this.snowfallPoints = new THREE.Points(this.snowfallGeo, this.snowfallMat);
    this.snowfallPoints.frustumCulled = false;
    this.group.add(this.snowfallPoints);
  }

  public spawn(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    size: number,
    maxLife: number,
    hexColor: number,
    gravity = 11
  ): void {
    const slot = this.slots[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_BURST_PARTICLES;

    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = 0;
    slot.maxLife = maxLife;
    slot.size = size;
    slot.gravity = gravity;
    this._color.setHex(hexColor);
    slot.r = this._color.r;
    slot.g = this._color.g;
    slot.b = this._color.b;
  }

  public emitSnowSpray(
    x: number,
    z: number,
    dirX: number,
    dirZ: number,
    speed: number,
    count: number,
    heated: boolean
  ): void {
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 2.8;
      const vx = dirX * (2.5 + speed * 0.35) + spread;
      const vz = dirZ * (2.5 + speed * 0.35) + (Math.random() - 0.5) * 2.8;
      const vy = 2.4 + Math.random() * 3.2;
      const isSteam = heated && Math.random() < 0.28;
      this.spawn(
        x + (Math.random() - 0.5) * 0.7,
        0.35 + Math.random() * 0.3,
        z + (Math.random() - 0.5) * 0.7,
        vx * (isSteam ? 0.45 : 1),
        isSteam ? 2.6 + Math.random() * 1.8 : vy,
        vz * (isSteam ? 0.45 : 1),
        isSteam ? 1.15 : 0.75 + Math.random() * 0.75,
        isSteam ? 0.65 : 0.42 + Math.random() * 0.28,
        isSteam ? 0xffb88c : 0xeaf4ff,
        isSteam ? -1.4 : 13.5
      );
    }
  }

  public emitDriftSmash(x: number, z: number, heated: boolean): void {
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 3.5 + Math.random() * 7.5;
      const isGolden = i < 6;
      const isEmber = heated && i >= 6 && i < 12;
      this.spawn(
        x + (Math.random() - 0.5) * 1.4,
        0.5 + Math.random() * 0.6,
        z + (Math.random() - 0.5) * 1.4,
        Math.cos(a) * spd,
        4.2 + Math.random() * 5.2,
        Math.sin(a) * spd,
        isGolden ? 1.05 : 1.1 + Math.random() * 0.9,
        0.55 + Math.random() * 0.38,
        isGolden ? 0xfbbf24 : isEmber ? 0xff7a33 : 0xf0f7ff,
        14
      );
    }
  }

  public emitSparkles(x: number, y: number, z: number, count: number, color = 0xfbbf24): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.4;
      this.spawn(
        x,
        y,
        z,
        Math.cos(a) * spd,
        3.2 + Math.random() * 2.5,
        Math.sin(a) * spd,
        0.72,
        0.5 + Math.random() * 0.25,
        color,
        7
      );
    }
  }

  public emitChimneyPuff(pos: THREE.Vector3): void {
    this.spawn(
      pos.x + (Math.random() - 0.5) * 0.2,
      pos.y,
      pos.z + (Math.random() - 0.5) * 0.2,
      0.55 + Math.random() * 0.4,
      1.35 + Math.random() * 0.5,
      -0.3 + Math.random() * 0.5,
      1.35,
      2.4,
      0x9cb3cf,
      -0.35
    );
  }

  public update(
    dt: number,
    elapsed: number,
    focusX: number,
    focusZ: number,
    snowfallIntensity: number
  ): void {
    let anyChanged = false;
    for (let i = 0; i < MAX_BURST_PARTICLES; i++) {
      const s = this.slots[i];
      if (!s.active) continue;
      anyChanged = true;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        this._dummy.position.set(0, -50, 0);
        this._dummy.scale.setScalar(0.001);
        this._dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this._dummy.matrix);
        continue;
      }

      s.vy -= s.gravity * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      if (s.y < 0.08) {
        s.y = 0.08;
        s.vy *= -0.25;
        s.vx *= 0.7;
        s.vz *= 0.7;
      }

      const ratio = 1 - s.life / s.maxLife;
      const scale = s.size * Math.min(1, ratio * 1.4);
      this._dummy.position.set(s.x, s.y, s.z);
      this._dummy.rotation.set(s.life * 4, s.life * 3, 0);
      this._dummy.scale.setScalar(Math.max(0.01, scale));
      this._dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this._dummy.matrix);
      this.instanced.setColorAt(i, this._color.setRGB(s.r, s.g, s.b));
    }

    if (anyChanged) {
      this.instanced.instanceMatrix.needsUpdate = true;
      if (this.instanced.instanceColor) {
        this.instanced.instanceColor.needsUpdate = true;
      }
    }

    // Update ambient falling snowfall curtain centered around the active camera focus
    const fallSpeed = 3.8 * snowfallIntensity;
    const windX = 1.4 * snowfallIntensity;
    const halfSpan = 48;
    for (let i = 0; i < SNOWFALL_COUNT; i++) {
      const idx = i * 3;
      const phase = this.snowfallDrift[i];
      let x = this.snowfallPos[idx] + (windX + Math.sin(elapsed * 1.4 + phase) * 0.9) * dt;
      let y = this.snowfallPos[idx + 1] - fallSpeed * (0.75 + (i % 5) * 0.1) * dt;
      let z = this.snowfallPos[idx + 2] + Math.cos(elapsed * 1.1 + phase) * 0.6 * dt;

      if (y < 0.1) {
        y = 26 + Math.random() * 4;
        x = focusX + (Math.random() - 0.5) * halfSpan * 2;
        z = focusZ + (Math.random() - 0.5) * halfSpan * 2;
      }
      // Keep flakes wrapped around the truck/camera so snowfall stays lush everywhere
      if (x - focusX > halfSpan) x -= halfSpan * 2;
      if (x - focusX < -halfSpan) x += halfSpan * 2;
      if (z - focusZ > halfSpan) z -= halfSpan * 2;
      if (z - focusZ < -halfSpan) z += halfSpan * 2;

      this.snowfallPos[idx] = x;
      this.snowfallPos[idx + 1] = y;
      this.snowfallPos[idx + 2] = z;
    }
    (this.snowfallGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  public dispose(): void {
    this.burstGeo.dispose();
    this.burstMat.dispose();
    this.snowfallGeo.dispose();
    this.snowfallMat.dispose();
  }
}
