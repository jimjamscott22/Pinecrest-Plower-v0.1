import * as THREE from 'three';
import {
  BuildingPlacement,
  ROAD_EXCLUSIONS,
  ROAD_RECTS,
  STREET_LAMPS,
  TOWN_BUILDINGS,
  TOWN_SNOWMEN,
  WORLD_HALF_SIZE,
  isPointInRect,
  isPointOnRoad,
} from './townData';

export interface AnimatedSnowman {
  group: THREE.Group;
  x: number;
  z: number;
  wobble: number;
  wobblePhase: number;
}

export interface TownWorldRefs {
  group: THREE.Group;
  chimneyTops: THREE.Vector3[];
  snowmen: AnimatedSnowman[];
  clockHands: { hour: THREE.Mesh; minute: THREE.Mesh } | null;
  dispose: () => void;
}

function createCobbleRoadTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base deep snowy village ground outside roads
  ctx.fillStyle = '#c8d9ee';
  ctx.fillRect(0, 0, size, size);

  // Subtle icy-blue snow texture variation across lawns
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 4 + Math.random() * 14;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(240, 248, 255, 0.16)' : 'rgba(148, 174, 209, 0.14)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const worldToPx = (v: number) => ((v + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * size;
  const scalePx = size / (WORLD_HALF_SIZE * 2);

  // Draw snow-curb border around every road first
  ctx.fillStyle = '#8fa4bf';
  for (const r of ROAD_RECTS) {
    const x = worldToPx(r.x - r.w * 0.5) - 4;
    const z = worldToPx(r.z - r.d * 0.5) - 4;
    ctx.fillRect(x, z, r.w * scalePx + 8, r.d * scalePx + 8);
  }

  // Draw crisp dark cleared wet mountain asphalt / cobblestone roadbed
  ctx.fillStyle = '#1b2434';
  for (const r of ROAD_RECTS) {
    const x = worldToPx(r.x - r.w * 0.5);
    const z = worldToPx(r.z - r.d * 0.5);
    ctx.fillRect(x, z, r.w * scalePx, r.d * scalePx);
  }

  // Subtle cobblestone & asphalt grit texture strictly over roads
  for (let i = 0; i < 6500; i++) {
    const wx = (Math.random() * 2 - 1) * WORLD_HALF_SIZE;
    const wz = (Math.random() * 2 - 1) * WORLD_HALF_SIZE;
    if (!isPointOnRoad(wx, wz, -0.3)) continue;
    const px = worldToPx(wx);
    const pz = worldToPx(wz);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(59, 77, 107, 0.24)' : 'rgba(13, 18, 28, 0.28)';
    ctx.fillRect(px, pz, 3, 2);
  }

  // Warm painted village road lane dashes
  ctx.strokeStyle = 'rgba(235, 178, 72, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.setLineDash([12, 14]);
  const drawDashLine = (x1: number, z1: number, x2: number, z2: number) => {
    ctx.beginPath();
    ctx.moveTo(worldToPx(x1), worldToPx(z1));
    ctx.lineTo(worldToPx(x2), worldToPx(z2));
    ctx.stroke();
  };
  drawDashLine(-34, -34, 34, -34);
  drawDashLine(-34, 34, 34, 34);
  drawDashLine(-34, -34, -34, 34);
  drawDashLine(34, -34, 34, 34);
  drawDashLine(-32, 0, -13, 0);
  drawDashLine(13, 0, 32, 0);
  drawDashLine(0, -32, 0, -13);
  drawDashLine(0, 13, 0, 32);
  ctx.setLineDash([]);

  // Central Town Square concentric cobblestone rings
  ctx.strokeStyle = 'rgba(116, 140, 176, 0.28)';
  ctx.lineWidth = 2;
  const cx = worldToPx(0);
  const cz = worldToPx(0);
  for (const rad of [5.2, 7.6, 10.2]) {
    ctx.beginPath();
    ctx.arc(cx, cz, rad * scalePx, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Restore snowy central clocktower island
  for (const ex of ROAD_EXCLUSIONS) {
    const x = worldToPx(ex.x - ex.w * 0.5);
    const z = worldToPx(ex.z - ex.d * 0.5);
    ctx.fillStyle = '#c8d9ee';
    ctx.fillRect(x, z, ex.w * scalePx, ex.d * scalePx);
    ctx.strokeStyle = '#6c7d96';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, z, ex.w * scalePx, ex.d * scalePx);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createWindowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 36, 4, 32, 32, 34);
  grad.addColorStop(0, '#fff5cc');
  grad.addColorStop(0.55, '#fbbf24');
  grad.addColorStop(1, '#c26a19');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  // Dark wooden muntin crossbars
  ctx.fillStyle = '#3b2416';
  ctx.fillRect(0, 0, 64, 6);
  ctx.fillRect(0, 58, 64, 6);
  ctx.fillRect(0, 0, 6, 64);
  ctx.fillRect(58, 0, 6, 64);
  ctx.fillRect(29, 0, 6, 64);
  ctx.fillRect(0, 29, 64, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createClockFaceTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fef6d8';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#332419';
  ctx.lineWidth = 6;
  ctx.stroke();

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44);
    ctx.lineTo(64 + Math.cos(a) * 53, 64 + Math.sin(a) * 53);
    ctx.lineWidth = i % 3 === 0 ? 4.5 : 2.5;
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLampPoolTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 198, 102, 0.44)');
  grad.addColorStop(0.45, 'rgba(245, 165, 36, 0.18)');
  grad.addColorStop(1, 'rgba(245, 165, 36, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildStarryTown(maxAnisotropy: number): TownWorldRefs {
  const group = new THREE.Group();
  const chimneyTops: THREE.Vector3[] = [];
  const snowmen: AnimatedSnowman[] = [];
  let clockHands: { hour: THREE.Mesh; minute: THREE.Mesh } | null = null;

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

  // 1. Extended Snow Terrain Apron (so the village never floats in an empty void!)
  const outerGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb7cbe4,
      roughness: 0.92,
      metalness: 0.02,
    })
  );
  const outerGround = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(340, 340)), outerGroundMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.06;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  // Playable Town Base Plate with procedural cobblestone/asphalt road network
  const roadTex = createCobbleRoadTexture();
  roadTex.anisotropy = maxAnisotropy;
  textures.push(roadTex);
  const townGroundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: roadTex,
      roughness: 0.72,
      metalness: 0.08,
    })
  );
  const townGround = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2, WORLD_HALF_SIZE * 2)),
    townGroundMat
  );
  townGround.rotation.x = -Math.PI / 2;
  townGround.position.y = 0;
  townGround.receiveShadow = true;
  group.add(townGround);

  // Shared Architectural Materials
  const snowCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6f0fc,
      roughness: 0.85,
      metalness: 0.02,
    })
  );
  const stoneMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5d687a,
      roughness: 0.92,
      metalness: 0.05,
    })
  );
  const timberTrimMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3f291c,
      roughness: 0.88,
      metalness: 0.04,
    })
  );
  const winTex = createWindowTexture();
  textures.push(winTex);
  const glowingWindowMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: winTex,
      emissive: 0xffb340,
      emissiveMap: winTex,
      emissiveIntensity: 1.55,
      roughness: 0.25,
    })
  );
  const ironMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c2432,
      roughness: 0.42,
      metalness: 0.78,
    })
  );

  // 2. Build Multi-Part Cozy Mountain Buildings (bottom-center grounded)
  const buildBuilding = (b: BuildingPlacement) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(b.x, 0, b.z);
    bGroup.rotation.y = b.rotY;
    group.add(bGroup);

    const wallMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: b.wallColor,
        roughness: 0.86,
        metalness: 0.04,
      })
    );
    const roofMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: b.roofColor,
        roughness: 0.74,
        metalness: 0.08,
      })
    );

    // Stone foundation plinth
    const plinthH = 0.55;
    const plinth = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.w + 0.3, plinthH, b.d + 0.3)),
      stoneMat
    );
    plinth.position.y = plinthH * 0.5;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    bGroup.add(plinth);

    if (b.kind === 'clocktower') {
      // Iconic Pinecrest Clock Tower in Town Square
      const shaft = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.4, 7.6, 3.4)),
        wallMat
      );
      shaft.position.y = plinthH + 3.8;
      shaft.castShadow = true;
      shaft.receiveShadow = true;
      bGroup.add(shaft);

      // Corner stone pilasters
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pilaster = new THREE.Mesh(
            trackGeo(new THREE.BoxGeometry(0.45, 7.8, 0.45)),
            stoneMat
          );
          pilaster.position.set(sx * 1.65, plinthH + 3.9, sz * 1.65);
          bGroup.add(pilaster);
        }
      }

      // Belfry deck & snow-capped spire
      const belfry = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.9, 0.55, 3.9)),
        timberTrimMat
      );
      belfry.position.y = plinthH + 7.7;
      bGroup.add(belfry);

      const spire = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(2.85, 4.1, 4)),
        roofMat
      );
      spire.rotation.y = Math.PI / 4;
      spire.position.y = plinthH + 10.0;
      spire.castShadow = true;
      bGroup.add(spire);

      const spireSnow = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(2.96, 2.6, 4)),
        snowCapMat
      );
      spireSnow.rotation.y = Math.PI / 4;
      spireSnow.position.y = plinthH + 10.85;
      bGroup.add(spireSnow);

      // Glowing 4-sided clock faces
      const clockTex = createClockFaceTexture();
      textures.push(clockTex);
      const clockMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: clockTex,
          emissive: 0xffe099,
          emissiveMap: clockTex,
          emissiveIntensity: 1.15,
          roughness: 0.3,
        })
      );
      const faceGeo = trackGeo(new THREE.CircleGeometry(1.05, 20));
      const dirs: [number, number, number][] = [
        [0, 1.72, 0],
        [0, -1.72, Math.PI],
        [1.72, 0, Math.PI / 2],
        [-1.72, 0, -Math.PI / 2],
      ];
      for (const [fx, fz, ry] of dirs) {
        const face = new THREE.Mesh(faceGeo, clockMat);
        face.position.set(fx, plinthH + 5.7, fz);
        face.rotation.y = ry;
        bGroup.add(face);
      }

      // Animated clock hands on front (+Z) face
      const handMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x1e1b18 }));
      const hourHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.58, 0.04)), handMat);
      hourHand.position.set(0, plinthH + 5.7, 1.76);
      bGroup.add(hourHand);
      const minuteHand = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.82, 0.04)), handMat);
      minuteHand.position.set(0, plinthH + 5.7, 1.78);
      bGroup.add(minuteHand);
      clockHands = { hour: hourHand, minute: minuteHand };
      return;
    }

    // Main wall volume
    const wallH = b.h * 0.56;
    const walls = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(b.w, wallH, b.d)),
      wallMat
    );
    walls.position.y = plinthH + wallH * 0.5;
    walls.castShadow = true;
    walls.receiveShadow = true;
    bGroup.add(walls);

    // Timber corner posts
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.32, wallH + 0.08, 0.32)),
          timberTrimMat
        );
        post.position.set(sx * (b.w * 0.5 - 0.1), plinthH + wallH * 0.5, sz * (b.d * 0.5 - 0.1));
        bGroup.add(post);
      }
    }

    // Pitched Gable Roof (Extruded triangular prism with overhang + snow blanket)
    const roofH = b.kind === 'lodge' ? b.h * 0.62 : b.h * 0.44;
    const overW = b.w * 0.5 + 0.65;
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-overW, 0);
    roofShape.lineTo(0, roofH);
    roofShape.lineTo(overW, 0);
    roofShape.closePath();

    const roofGeo = trackGeo(
      new THREE.ExtrudeGeometry(roofShape, {
        depth: b.d + 1.1,
        bevelEnabled: false,
      })
    );
    roofGeo.translate(0, 0, -(b.d + 1.1) * 0.5);
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.position.y = plinthH + wallH - 0.05;
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    bGroup.add(roofMesh);

    // Thick cozy snow blanket resting over the pitched roof slopes
    const snowRoofShape = new THREE.Shape();
    snowRoofShape.moveTo(-overW - 0.1, 0.06);
    snowRoofShape.lineTo(0, roofH + 0.28);
    snowRoofShape.lineTo(overW + 0.1, 0.06);
    snowRoofShape.lineTo(overW - 0.18, -0.04);
    snowRoofShape.lineTo(0, roofH - 0.08);
    snowRoofShape.lineTo(-overW + 0.18, -0.04);
    snowRoofShape.closePath();

    const snowRoofGeo = trackGeo(
      new THREE.ExtrudeGeometry(snowRoofShape, {
        depth: b.d + 1.25,
        bevelEnabled: true,
        bevelThickness: 0.08,
        bevelSize: 0.06,
        bevelSegments: 2,
      })
    );
    snowRoofGeo.translate(0, 0, -(b.d + 1.25) * 0.5);
    const snowRoof = new THREE.Mesh(snowRoofGeo, snowCapMat);
    snowRoof.position.y = plinthH + wallH;
    snowRoof.receiveShadow = true;
    bGroup.add(snowRoof);

    // Warm Glowing Windows along front and back facades
    const winW = 1.15;
    const winH = 1.25;
    const winCols = b.w > 9.5 ? 3 : 2;
    const winGeo = trackGeo(new THREE.PlaneGeometry(winW, winH));
    for (let i = 0; i < winCols; i++) {
      const wx = ((i + 0.5) / winCols - 0.5) * (b.w - 1.8);
      for (const side of [-1, 1]) {
        // Leave center front open on garage for the wide bay door
        if (b.kind === 'garage' && side === 1 && i === 1) continue;
        const win = new THREE.Mesh(winGeo, glowingWindowMat);
        win.position.set(wx, plinthH + wallH * 0.52, side * (b.d * 0.5 + 0.04));
        if (side === -1) win.rotation.y = Math.PI;
        bGroup.add(win);
      }
    }

    // Side gable windows
    for (const sx of [-1, 1]) {
      const sideWin = new THREE.Mesh(winGeo, glowingWindowMat);
      sideWin.position.set(sx * (b.w * 0.5 + 0.04), plinthH + wallH * 0.52, 0);
      sideWin.rotation.y = sx * (Math.PI / 2);
      bGroup.add(sideWin);
    }

    // Special details: Garage bay door or Bakery striped awning
    if (b.kind === 'garage') {
      const bayDoor = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(3.8, 2.6, 0.16)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xffd27d,
            emissive: 0xf59e0b,
            emissiveIntensity: 0.75,
            roughness: 0.4,
          })
        )
      );
      bayDoor.position.set(0, plinthH + 1.3, b.d * 0.5 + 0.06);
      bGroup.add(bayDoor);

      const signBoard = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(4.6, 0.72, 0.2)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.5 }))
      );
      signBoard.position.set(0, plinthH + wallH + 0.2, b.d * 0.5 + 0.35);
      bGroup.add(signBoard);
    } else if (b.kind === 'bakery' || b.kind === 'inn') {
      const awning = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(b.w * 0.7, 0.18, 1.35)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xb83232, roughness: 0.72 }))
      );
      awning.position.set(0, plinthH + 1.95, b.d * 0.5 + 0.6);
      awning.rotation.x = 0.25;
      bGroup.add(awning);
    }

    // Stone Chimney with smoke emitter coordinate
    if (b.hasChimney) {
      const chimX = b.w * 0.26;
      const chimZ = -b.d * 0.2;
      const chimH = wallH + roofH + 0.9;
      const chimney = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.95, chimH, 0.95)),
        stoneMat
      );
      chimney.position.set(chimX, plinthH + chimH * 0.5, chimZ);
      chimney.castShadow = true;
      bGroup.add(chimney);

      const worldChim = new THREE.Vector3(chimX, plinthH + chimH + 0.2, chimZ);
      worldChim.applyAxisAngle(new THREE.Vector3(0, 1, 0), b.rotY);
      worldChim.x += b.x;
      worldChim.z += b.z;
      chimneyTops.push(worldChim);
    }
  };

  TOWN_BUILDINGS.forEach(buildBuilding);

  // 3. Wrought-Iron Streetlamps with Glowing Amber Lanterns & Soft Ground Pools
  const lampPostGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.13, 4.4, 8));
  const lampArmGeo = trackGeo(new THREE.BoxGeometry(0.75, 0.08, 0.08));
  const lampCageGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.52, 6));
  const lampCapGeo = trackGeo(new THREE.ConeGeometry(0.32, 0.25, 6));
  const lanternBulbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff0c2,
      emissive: 0xffb338,
      emissiveIntensity: 3.0,
      roughness: 0.15,
    })
  );
  const poolTex = createLampPoolTexture();
  textures.push(poolTex);
  const poolMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.85,
    })
  );
  const poolGeo = trackGeo(new THREE.PlaneGeometry(10.5, 10.5));

  for (const lamp of STREET_LAMPS) {
    const lGroup = new THREE.Group();
    lGroup.position.set(lamp.x, 0, lamp.z);
    group.add(lGroup);

    const post = new THREE.Mesh(lampPostGeo, ironMat);
    post.position.y = 2.2;
    post.castShadow = true;
    lGroup.add(post);

    const arm = new THREE.Mesh(lampArmGeo, ironMat);
    arm.position.set(0.32, 4.35, 0);
    lGroup.add(arm);

    const bulb = new THREE.Mesh(lampCageGeo, lanternBulbMat);
    bulb.position.set(0.65, 4.02, 0);
    lGroup.add(bulb);

    const cap = new THREE.Mesh(lampCapGeo, ironMat);
    cap.position.set(0.65, 4.4, 0);
    lGroup.add(cap);

    const pool = new THREE.Mesh(poolGeo, poolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0.55, 0.045, 0);
    pool.renderOrder = 3;
    lGroup.add(pool);

    if (lamp.hasPointLight) {
      const pt = new THREE.PointLight(0xffb44c, 8.5, 22, 1.8);
      pt.position.set(0.65, 3.85, 0);
      lGroup.add(pt);
    }
  }

  // 4. Playful Town Snowmen (wobble when honked at!)
  const carrotMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }));
  const scarfMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.78 }));
  const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x18202c, roughness: 0.7 }));

  for (const sm of TOWN_SNOWMEN) {
    const smGroup = new THREE.Group();
    smGroup.position.set(sm.x, 0, sm.z);
    smGroup.rotation.y = sm.rotY;
    group.add(smGroup);

    const bottom = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.66, 12, 10)), snowCapMat);
    bottom.position.y = 0.56;
    bottom.castShadow = true;
    smGroup.add(bottom);

    const mid = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.48, 12, 10)), snowCapMat);
    mid.position.y = 1.38;
    mid.castShadow = true;
    smGroup.add(mid);

    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.34, 12, 10)), snowCapMat);
    head.position.y = 2.0;
    head.castShadow = true;
    smGroup.add(head);

    const scarf = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.32, 0.09, 8, 16)), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.72;
    smGroup.add(scarf);

    const nose = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.06, 0.32, 8)), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 2.0, 0.42);
    smGroup.add(nose);

    const brim = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.36, 0.36, 0.06, 12)), hatMat);
    brim.position.y = 2.3;
    smGroup.add(brim);

    const crown = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.24, 0.22, 0.38, 12)), hatMat);
    crown.position.y = 2.52;
    smGroup.add(crown);

    snowmen.push({ group: smGroup, x: sm.x, z: sm.z, wobble: 0, wobblePhase: Math.random() * 6 });
  }

  // 5. Instanced Multi-Tiered Snow-Laden Alpine Conifers (natural village groves & forest border)
  const treePositions: { x: number; z: number; s: number }[] = [];
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const isClearForTree = (x: number, z: number): boolean => {
    if (isPointOnRoad(x, z, 3.0)) return false;
    for (const b of TOWN_BUILDINGS) {
      const r = Math.max(b.w, b.d) * 0.5 + 3.4;
      if (Math.hypot(x - b.x, z - b.z) < r) return false;
    }
    for (const l of STREET_LAMPS) {
      if (Math.hypot(x - l.x, z - l.z) < 2.6) return false;
    }
    for (const sm of TOWN_SNOWMEN) {
      if (Math.hypot(x - sm.x, z - sm.z) < 2.6) return false;
    }
    for (const t of treePositions) {
      if (Math.hypot(x - t.x, z - t.z) < 3.4) return false;
    }
    return true;
  };

  // Place cozy inner-yard pines + dense outer alpine forest perimeter
  for (let attempt = 0; attempt < 900 && treePositions.length < 185; attempt++) {
    const outerRing = attempt > 150;
    let x: number;
    let z: number;
    if (!outerRing) {
      x = (rand() * 2 - 1) * 52;
      z = (rand() * 2 - 1) * 52;
    } else {
      const angle = rand() * Math.PI * 2;
      const dist = 54 + rand() * 34;
      x = Math.cos(angle) * dist;
      z = Math.sin(angle) * dist;
    }
    if (isClearForTree(x, z)) {
      treePositions.push({ x, z, s: 0.85 + rand() * 0.32 });
    }
  }

  const treeCount = treePositions.length;
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b3222, roughness: 0.92 }));
  const pineMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c4a3c, roughness: 0.86 }));
  const pineSnowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xdce9f9, roughness: 0.84 }));

  const trunkInst = new THREE.InstancedMesh(
    trackGeo(new THREE.CylinderGeometry(0.2, 0.3, 1.4, 7)),
    trunkMat,
    treeCount
  );
  const tier1Inst = new THREE.InstancedMesh(
    trackGeo(new THREE.ConeGeometry(1.65, 2.7, 7)),
    pineMat,
    treeCount
  );
  const tier2Inst = new THREE.InstancedMesh(
    trackGeo(new THREE.ConeGeometry(1.25, 2.3, 7)),
    pineMat,
    treeCount
  );
  const capInst = new THREE.InstancedMesh(
    trackGeo(new THREE.ConeGeometry(0.86, 1.55, 7)),
    pineSnowMat,
    treeCount
  );

  const dummy = new THREE.Object3D();
  const tintColor = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    const { x, z, s } = treePositions[i];
    const ry = rand() * Math.PI * 2;

    dummy.position.set(x, 0.7 * s, z);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 2.4 * s, z);
    dummy.updateMatrix();
    tier1Inst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 3.85 * s, z);
    dummy.updateMatrix();
    tier2Inst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 4.95 * s, z);
    dummy.updateMatrix();
    capInst.setMatrixAt(i, dummy.matrix);

    // Subtle ±10% organic tint variation per pine
    tintColor.setHSL(0.44 + (rand() - 0.5) * 0.04, 0.42, 0.2 + (rand() - 0.5) * 0.05);
    tier1Inst.setColorAt(i, tintColor);
    tier2Inst.setColorAt(i, tintColor);
  }

  for (const inst of [trunkInst, tier1Inst, tier2Inst, capInst]) {
    inst.castShadow = true;
    inst.receiveShadow = true;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
  }

  // 6. Natural Perimeter Alpine Mountain Peaks blending into night horizon fog
  const peakMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x16253f,
      roughness: 0.94,
      metalness: 0.05,
    })
  );
  const peakSnowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9bb5d6,
      roughness: 0.88,
    })
  );
  const peakCount = 24;
  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2 + 0.12;
    const dist = 94 + (i % 3) * 14;
    const px = Math.cos(a) * dist;
    const pz = Math.sin(a) * dist;
    const h = 24 + (i % 4) * 9;
    const r = 18 + (i % 3) * 6;

    const peak = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(r, h, 6)), peakMat);
    peak.position.set(px, h * 0.44, pz);
    peak.rotation.y = a;
    group.add(peak);

    const peakCap = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(r * 0.46, h * 0.46, 6)),
      peakSnowMat
    );
    peakCap.position.set(px, h * 0.72, pz);
    peakCap.rotation.y = a;
    group.add(peakCap);
  }

  // 7. Overhead Starry Alpine Sky Dome Points
  const starCount = 420;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const sColor = new THREE.Color();
  for (let i = 0; i < starCount; i++) {
    const theta = rand() * Math.PI * 2;
    const phi = rand() * Math.PI * 0.42;
    const radius = 145;
    starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * radius;
    starPositions[i * 3 + 1] = Math.cos(phi) * radius * 0.55 + 22;
    starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * radius;

    sColor.setHSL(0.12 + rand() * 0.48, 0.35, 0.85 + rand() * 0.15);
    starColors[i * 3] = sColor.r;
    starColors[i * 3 + 1] = sColor.g;
    starColors[i * 3 + 2] = sColor.b;
  }
  const starGeo = trackGeo(new THREE.BufferGeometry());
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  const starMat = trackMat(
    new THREE.PointsMaterial({
      size: 1.4,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      fog: false,
    })
  );
  const stars = new THREE.Points(starGeo, starMat);
  group.add(stars);

  // Guard against accidental check unused import
  void isPointInRect;

  return {
    group,
    chimneyTops,
    snowmen,
    clockHands,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
