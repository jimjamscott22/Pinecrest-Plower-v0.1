import * as THREE from 'three';
import { UpgradeLevels } from './types';

export interface TruckVisualRefs {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  bladeGroup: THREE.Group;
  bladeMoldboard: THREE.Mesh;
  heatedBar: THREE.Mesh;
  heatedGlowLight: THREE.PointLight;
  beaconSpinner: THREE.Group;
  beaconLight: THREE.PointLight;
  headlightSpot: THREE.SpotLight;
  headlightTarget: THREE.Object3D;
  wheelPivotsFront: THREE.Group[];
  wheelMeshes: THREE.Mesh[];
  turboFlames: THREE.Mesh[];
  exhaustUpgrades: THREE.Mesh[];
  bladeHalfWidth: number;
  dispose: () => void;
}

function createHazardStripeTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = '#18181b';
  for (let x = -64; x < 320; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 18, 64);
    ctx.lineTo(x + 42, 0);
    ctx.lineTo(x + 24, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(5, 10, 20, 0.72)');
  grad.addColorStop(0.6, 'rgba(5, 10, 20, 0.36)');
  grad.addColorStop(1, 'rgba(5, 10, 20, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildPlowTruck(
  isSoftwareGl: boolean,
  maxAnisotropy: number,
  initialUpgrades: UpgradeLevels
): TruckVisualRefs {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared PBR Materials with deliberate roughness/metalness contrast
  const redPaintMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd82b2b,
      roughness: 0.28,
      metalness: 0.15,
      clearcoat: 0.75,
      clearcoatRoughness: 0.22,
    })
  );
  const darkChassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d232e,
      roughness: 0.82,
      metalness: 0.35,
    })
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdbe4ef,
      roughness: 0.18,
      metalness: 0.92,
    })
  );
  const warmWoodMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7c4e2c,
      roughness: 0.86,
      metalness: 0.02,
    })
  );
  const cabGlassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1e2c42,
      emissive: 0xffb347,
      emissiveIntensity: 0.28, // Warm cozy interior cab glow at night
      roughness: 0.12,
      metalness: 0.1,
      clearcoat: 1.0,
    })
  );
  const tireMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161920,
      roughness: 0.92,
      metalness: 0.04,
    })
  );
  const rimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc2ccd9,
      roughness: 0.28,
      metalness: 0.85,
    })
  );
  const headlightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8dc,
      emissive: 0xffe8a3,
      emissiveIntensity: 2.8,
      roughness: 0.1,
    })
  );
  const taillightMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff2a2a,
      emissive: 0xff1e1e,
      emissiveIntensity: 2.0,
      roughness: 0.2,
    })
  );
  const amberGlassMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xff9f1c,
      emissiveIntensity: 2.6,
      roughness: 0.15,
    })
  );

  const hazardTex = createHazardStripeTexture();
  hazardTex.anisotropy = maxAnisotropy;
  textures.push(hazardTex);

  const bladeSteelMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0b429,
      roughness: 0.36,
      metalness: 0.52,
    })
  );
  const hazardMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: hazardTex,
      roughness: 0.45,
      metalness: 0.25,
    })
  );
  const heatedBarMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff6b2b,
      emissive: 0xff5200,
      emissiveIntensity: 2.4,
      roughness: 0.25,
      metalness: 0.4,
    })
  );

  // Soft radial contact shadow flush on the ground
  const shadowTex = createRadialShadowTexture();
  textures.push(shadowTex);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  const contactShadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.4, 6.4)), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.04, 0.15);
  contactShadow.renderOrder = 2;
  root.add(contactShadow);

  // 1. Primary Chassis Frame & Heavy Front/Rear Bumpers (+Z is forward)
  const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.05, 0.42, 4.65)), darkChassisMat);
  chassis.position.set(0, 0.72, -0.05);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  const rearBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.3, 0.28, 0.32)), chromeMat);
  rearBumper.position.set(0, 0.68, -2.42);
  rearBumper.castShadow = true;
  bodyGroup.add(rearBumper);

  // 2. Sculpted Hood & Front Grille
  const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.76, 1.55)), redPaintMat);
  hood.position.set(0, 1.24, 1.38);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyGroup.add(hood);

  const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.56, 0.12)), chromeMat);
  grille.position.set(0, 1.22, 2.16);
  bodyGroup.add(grille);

  // 3. Beveled Cab Body + Roof + Windows
  const cabLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.12, 0.85, 1.72)), redPaintMat);
  cabLower.position.set(0, 1.32, -0.08);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  bodyGroup.add(cabLower);

  const cabUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 0.78, 1.52)), redPaintMat);
  cabUpper.position.set(0, 2.08, -0.14);
  cabUpper.castShadow = true;
  cabUpper.receiveShadow = true;
  bodyGroup.add(cabUpper);

  const cabRoofCap = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.06, 0.14, 1.62)), redPaintMat);
  cabRoofCap.position.set(0, 2.5, -0.14);
  cabRoofCap.castShadow = true;
  bodyGroup.add(cabRoofCap);

  // Windshield & Side Windows (warm cabin glow)
  const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.76, 0.58, 0.08)), cabGlassMat);
  windshield.position.set(0, 2.08, 0.61);
  windshield.rotation.x = -0.12;
  bodyGroup.add(windshield);

  const sideWindows = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.02, 0.52, 1.1)), cabGlassMat);
  sideWindows.position.set(0, 2.08, -0.14);
  bodyGroup.add(sideWindows);

  // 4. Flatbed with Cozy Wooden Side Rails & Salt/Grit Hopper
  const bedBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.24, 0.24, 1.68)), redPaintMat);
  bedBase.position.set(0, 1.05, -1.68);
  bedBase.castShadow = true;
  bedBase.receiveShadow = true;
  bodyGroup.add(bedBase);

  const railGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.66, 1.66));
  const leftRail = new THREE.Mesh(railGeo, warmWoodMat);
  leftRail.position.set(-1.05, 1.48, -1.68);
  leftRail.castShadow = true;
  bodyGroup.add(leftRail);

  const rightRail = new THREE.Mesh(railGeo, warmWoodMat);
  rightRail.position.set(1.05, 1.48, -1.68);
  rightRail.castShadow = true;
  bodyGroup.add(rightRail);

  const tailGate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.14, 0.62, 0.14)), warmWoodMat);
  tailGate.position.set(0, 1.46, -2.46);
  tailGate.castShadow = true;
  bodyGroup.add(tailGate);

  // Salt spreader hopper & snow mound inside the flatbed
  const hopper = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.75, 0.92, 0.58, 6)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72, metalness: 0.15 }))
  );
  hopper.position.set(0, 1.46, -1.68);
  hopper.rotation.y = Math.PI / 6;
  bodyGroup.add(hopper);

  // 5. Twin Chrome Exhaust Stacks + Turbo Flame Cones
  const exhaustUpgrades: THREE.Mesh[] = [];
  const turboFlames: THREE.Mesh[] = [];
  const flameMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );

  for (const side of [-1, 1]) {
    const stack = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 1.55, 10)), chromeMat);
    stack.position.set(side * 1.12, 1.92, -0.92);
    stack.castShadow = true;
    bodyGroup.add(stack);
    exhaustUpgrades.push(stack);

    const tip = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.09, 0.25, 10)), chromeMat);
    tip.position.set(side * 1.14, 2.75, -0.96);
    tip.rotation.x = -0.3;
    bodyGroup.add(tip);

    const flame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 1.1, 8)), flameMat);
    flame.position.set(side * 1.14, 3.2, -1.12);
    flame.rotation.x = -0.35;
    flame.visible = false;
    bodyGroup.add(flame);
    turboFlames.push(flame);
  }

  // 6. Spinning Amber Roof Beacon
  const beaconBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 12)), darkChassisMat);
  beaconBase.position.set(0, 2.6, -0.02);
  bodyGroup.add(beaconBase);

  const beaconDome = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.18, 0.21, 0.28, 12)), amberGlassMat);
  beaconDome.position.set(0, 2.78, -0.02);
  bodyGroup.add(beaconDome);

  const beaconSpinner = new THREE.Group();
  beaconSpinner.position.set(0, 2.82, -0.02);
  bodyGroup.add(beaconSpinner);

  const beaconConeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beaconCone = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.75, 2.6, 12, 1, true)), beaconConeMat);
  beaconCone.rotation.z = Math.PI / 2;
  beaconCone.position.set(1.3, 0, 0);
  beaconSpinner.add(beaconCone);

  const beaconLight = new THREE.PointLight(0xffa726, 2.8, 10, 2);
  beaconLight.position.set(0, 3.1, 0);
  bodyGroup.add(beaconLight);

  // 7. Twin Headlights + Volumetric Cones + Real SpotLight
  const coneMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff0b8,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  for (const side of [-1, 1]) {
    const lampRim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.22, 0.16, 12)), chromeMat);
    lampRim.rotation.x = Math.PI / 2;
    lampRim.position.set(side * 0.72, 1.2, 2.18);
    bodyGroup.add(lampRim);

    const bulb = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.16, 12)), headlightMat);
    bulb.position.set(side * 0.72, 1.2, 2.27);
    bodyGroup.add(bulb);

    // Volumetric light beam cone cutting through night snowfall
    const beam = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(1.9, 10.5, 14, 1, true)), coneMat);
    beam.rotation.x = -Math.PI / 2 + 0.08;
    beam.position.set(side * 0.72, 0.85, 7.5);
    bodyGroup.add(beam);

    // Rear glowing taillights
    const tail = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.18, 0.08)), taillightMat);
    tail.position.set(side * 0.85, 1.05, -2.52);
    bodyGroup.add(tail);
  }

  const headlightSpot = new THREE.SpotLight(0xffe9b5, 22, 34, Math.PI / 4.2, 0.55, 1.35);
  headlightSpot.position.set(0, 1.7, 2.2);
  headlightSpot.castShadow = false; // Keep directional moon as sole shadow caster for crisp 60fps
  const headlightTarget = new THREE.Object3D();
  headlightTarget.position.set(0, 0.0, 16);
  bodyGroup.add(headlightSpot);
  bodyGroup.add(headlightTarget);
  headlightSpot.target = headlightTarget;

  // 8. Four Chunky Wheels (Front steer pivots + spinning axles)
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.56, 0.56, 0.44, 16));
  wheelGeo.rotateZ(Math.PI / 2);
  const rimGeo = trackGeo(new THREE.CylinderGeometry(0.3, 0.3, 0.48, 10));
  rimGeo.rotateZ(Math.PI / 2);

  const wheelPivotsFront: THREE.Group[] = [];
  const wheelMeshes: THREE.Mesh[] = [];
  const wheelPositions: [number, number, number, boolean][] = [
    [-1.12, 0.56, 1.38, true],
    [1.12, 0.56, 1.38, true],
    [-1.12, 0.56, -1.45, false],
    [1.12, 0.56, -1.45, false],
  ];

  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const pivot = new THREE.Group();
    pivot.position.set(wx, wy, wz);
    root.add(pivot);
    if (isFront) wheelPivotsFront.push(pivot);

    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.castShadow = true;
    pivot.add(tire);
    wheelMeshes.push(tire);

    const rim = new THREE.Mesh(rimGeo, rimMat);
    tire.add(rim);
  }

  // 9. Articulated Hydraulic A-Frame + Curved Steel Plow Blade (Scales with Upgrades!)
  const bladeGroup = new THREE.Group();
  bladeGroup.position.set(0, 0.0, 2.35);
  bodyGroup.add(bladeGroup);

  const armGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.16, 1.05));
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, darkChassisMat);
    arm.position.set(side * 0.52, 0.62, 0.32);
    arm.rotation.y = -side * 0.22;
    bladeGroup.add(arm);
  }

  // Curved moldboard blade using ExtrudeGeometry for authentic concave snow-rolling profile
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.quadraticCurveTo(0.45, 0.42, 0.16, 1.18);
  bladeShape.lineTo(0.02, 1.18);
  bladeShape.quadraticCurveTo(0.28, 0.44, -0.14, 0);
  bladeShape.closePath();

  const rawMoldGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 1.0, // Unit width along Z before rotation, scaled dynamically by upgrade!
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 2,
  });
  rawMoldGeo.center();
  rawMoldGeo.rotateY(Math.PI / 2); // Now width spans X in [-0.5, 0.5]
  trackGeo(rawMoldGeo);

  const bladeMoldboard = new THREE.Mesh(rawMoldGeo, bladeSteelMat);
  bladeMoldboard.position.set(0, 0.64, 0.72);
  bladeMoldboard.rotation.y = 0.16; // Slight classic plow cast angle to roll snow rightward
  bladeMoldboard.castShadow = true;
  bladeMoldboard.receiveShadow = true;
  bladeGroup.add(bladeMoldboard);

  // Top hazard stripe trim mounted directly onto moldboard
  const hazardStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.98, 0.18, 0.12)), hazardMat);
  hazardStrip.position.set(0, 0.52, 0.12);
  bladeMoldboard.add(hazardStrip);

  // Glowing ember Heated Blade bottom edge (visible when heatedBlade >= 1)
  const heatedBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.02, 0.14, 0.24)), heatedBarMat);
  heatedBar.position.set(0, -0.56, 0.04);
  bladeMoldboard.add(heatedBar);

  const heatedGlowLight = new THREE.PointLight(0xff5e1a, 0, 7.5, 2);
  heatedGlowLight.position.set(0, 0.35, 1.15);
  bladeGroup.add(heatedGlowLight);

  const refs: TruckVisualRefs = {
    root,
    bodyGroup,
    bladeGroup,
    bladeMoldboard,
    heatedBar,
    heatedGlowLight,
    beaconSpinner,
    beaconLight,
    headlightSpot,
    headlightTarget,
    wheelPivotsFront,
    wheelMeshes,
    turboFlames,
    exhaustUpgrades,
    bladeHalfWidth: 1.8,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };

  applyTruckUpgrades(refs, initialUpgrades, isSoftwareGl);
  return refs;
}

export function applyTruckUpgrades(
  refs: TruckVisualRefs,
  upgrades: UpgradeLevels,
  isSoftwareGl: boolean
): void {
  const fullBladeWidth = 3.6 + upgrades.bladeWidth * 0.65;
  refs.bladeMoldboard.scale.set(fullBladeWidth, 1 + upgrades.bladeWidth * 0.05, 1);
  refs.bladeHalfWidth = fullBladeWidth * 0.5;

  const hasHeater = upgrades.heatedBlade > 0;
  refs.heatedBar.visible = hasHeater;
  refs.heatedGlowLight.intensity = hasHeater
    ? (isSoftwareGl ? 2.2 : 3.2) + upgrades.heatedBlade * 1.1
    : 0;

  // Bigger chrome exhaust stacks as Turbo upgrades increase
  const exhaustScale = 1 + upgrades.turboEngine * 0.14;
  for (const stack of refs.exhaustUpgrades) {
    stack.scale.set(exhaustScale, 1 + upgrades.turboEngine * 0.1, exhaustScale);
  }
}
