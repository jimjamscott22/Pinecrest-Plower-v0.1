import * as THREE from 'three';
import {
  DRIFT_SPAWN_CANDIDATES,
  SNOW_GRID_SIZE,
  TRUCK_SPAWN,
  WORLD_HALF_SIZE,
  isPointOnRoad,
} from './townData';

export interface PackedDrift {
  id: number;
  x: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  mesh: THREE.Group;
  cleared: boolean;
}

export interface PlowResult {
  cellsCleared: number;
  snowRemovedVolume: number;
  newClearedPercent: number;
}

export class SnowFieldSystem {
  public readonly group = new THREE.Group();
  public readonly snowBlanketMesh: THREE.Mesh;
  public readonly drifts: PackedDrift[] = [];

  private readonly gridSize = SNOW_GRID_SIZE;
  private readonly roadMask: Uint8Array;
  private readonly snowDepth: Float32Array; // 0 = cleared, 1 = full road snow, up to 1.4 = pushed berm
  private readonly totalRoadCells: number;
  private clearedRoadCells = 0;

  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly imageData: ImageData;
  private readonly texture: THREE.CanvasTexture;
  private textureDirty = false;

  private readonly driftGeoLarge: THREE.BufferGeometry;
  private readonly driftGeoMed: THREE.BufferGeometry;
  private readonly driftGeoSmall: THREE.BufferGeometry;
  private readonly driftMat: THREE.MeshStandardMaterial;
  private readonly snowMat: THREE.MeshStandardMaterial;
  private readonly snowPlaneGeo: THREE.PlaneGeometry;

  constructor(maxAnisotropy: number) {
    const N = this.gridSize;
    this.roadMask = new Uint8Array(N * N);
    this.snowDepth = new Float32Array(N * N);

    let roadCount = 0;
    for (let gz = 0; gz < N; gz++) {
      const wz = this.gridToWorld(gz);
      for (let gx = 0; gx < N; gx++) {
        const wx = this.gridToWorld(gx);
        const idx = gz * N + gx;
        if (isPointOnRoad(wx, wz, 0.15)) {
          this.roadMask[idx] = 1;
          roadCount++;
        }
      }
    }
    this.totalRoadCells = Math.max(1, roadCount);

    // Offscreen RGBA canvas driving the live snow blanket over roads
    this.canvas = document.createElement('canvas');
    this.canvas.width = N;
    this.canvas.height = N;
    this.ctx = this.canvas.getContext('2d')!;
    this.imageData = this.ctx.createImageData(N, N);

    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.anisotropy = Math.min(8, maxAnisotropy);

    this.snowPlaneGeo = new THREE.PlaneGeometry(WORLD_HALF_SIZE * 2, WORLD_HALF_SIZE * 2);
    this.snowMat = new THREE.MeshStandardMaterial({
      map: this.texture,
      transparent: true,
      roughness: 0.86,
      metalness: 0.04,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.snowBlanketMesh = new THREE.Mesh(this.snowPlaneGeo, this.snowMat);
    this.snowBlanketMesh.rotation.x = -Math.PI / 2;
    this.snowBlanketMesh.position.y = 0.032; // Offset > 0.02 above roadbed to avoid Z-fighting
    this.snowBlanketMesh.receiveShadow = true;
    this.snowBlanketMesh.renderOrder = 1;
    this.group.add(this.snowBlanketMesh);

    // Shared geometries & PBR material for 3D multi-lobe sculpted Packed Snowdrifts
    this.driftGeoLarge = new THREE.SphereGeometry(1.45, 14, 10);
    this.driftGeoLarge.scale(1.2, 0.62, 0.95);
    this.driftGeoMed = new THREE.SphereGeometry(1.05, 12, 9);
    this.driftGeoMed.scale(1.1, 0.58, 1.0);
    this.driftGeoSmall = new THREE.SphereGeometry(0.75, 10, 8);
    this.driftGeoSmall.scale(1.05, 0.55, 1.0);
    this.driftMat = new THREE.MeshStandardMaterial({
      color: 0xeaf2fc,
      roughness: 0.78,
      metalness: 0.04,
      emissive: 0x162640,
      emissiveIntensity: 0.22, // Subtle moonlit silhouette pop so drifts are easy to read at night
    });

    this.resetForNight(1, 7);
  }

  private gridToWorld(g: number): number {
    return ((g + 0.5) / this.gridSize) * (WORLD_HALF_SIZE * 2) - WORLD_HALF_SIZE;
  }

  private worldToGrid(w: number): number {
    return Math.floor(((w + WORLD_HALF_SIZE) / (WORLD_HALF_SIZE * 2)) * this.gridSize);
  }

  public getClearedPercent(): number {
    return Math.min(100, (this.clearedRoadCells / this.totalRoadCells) * 100);
  }

  public getRemainingDriftsCount(): number {
    let count = 0;
    for (let i = 0; i < this.drifts.length; i++) {
      if (!this.drifts[i].cleared) count++;
    }
    return count;
  }

  public resetForNight(night: number, driftCount: number): void {
    const N = this.gridSize;
    this.clearedRoadCells = 0;
    const data = this.imageData.data;

    for (let gz = 0; gz < N; gz++) {
      const wz = this.gridToWorld(gz);
      for (let gx = 0; gx < N; gx++) {
        const wx = this.gridToWorld(gx);
        const idx = gz * N + gx;
        if (this.roadMask[idx] === 1) {
          // Leave a small warm cleared patch right underneath the truck's garage spawn!
          const distSpawn = Math.hypot(wx - TRUCK_SPAWN.x, wz - TRUCK_SPAWN.z);
          if (distSpawn < 3.4) {
            this.snowDepth[idx] = 0;
            this.clearedRoadCells++;
          } else {
            // Subtle organic snow drift thickness variation across roads
            const wave =
              0.88 +
              0.12 * Math.sin(wx * 0.22 + night) * Math.cos(wz * 0.19 - night * 0.5);
            this.snowDepth[idx] = wave;
          }
        } else {
          this.snowDepth[idx] = 0;
        }
        this.writePixel(idx, data);
      }
    }

    this.ctx.putImageData(this.imageData, 0, 0);
    this.texture.needsUpdate = true;
    this.textureDirty = false;

    this.spawnPackedDrifts(night, driftCount);
  }

  private writePixel(idx: number, data: Uint8ClampedArray): void {
    const p = idx * 4;
    if (this.roadMask[idx] === 0) {
      data[p] = 0;
      data[p + 1] = 0;
      data[p + 2] = 0;
      data[p + 3] = 0;
      return;
    }

    const d = this.snowDepth[idx];
    if (d <= 0.08) {
      data[p + 3] = 0;
      return;
    }

    // Crisp moonlit winter snow tint; pushed snow berms (d > 1.05) read slightly brighter icy white
    const isBerm = d > 1.05;
    const t = Math.min(1, d);
    data[p] = isBerm ? 244 : Math.round(212 + t * 24);
    data[p + 1] = isBerm ? 248 : Math.round(226 + t * 20);
    data[p + 2] = isBerm ? 255 : Math.round(244 + t * 11);
    data[p + 3] = Math.round(Math.min(1, d * 1.15) * 246);
  }

  private spawnPackedDrifts(night: number, count: number): void {
    // Remove old drift groups
    for (const d of this.drifts) {
      this.group.remove(d.mesh);
    }
    this.drifts.length = 0;

    // Deterministic per-night shuffle of road candidates so each night feels fresh
    const pool = [...DRIFT_SPAWN_CANDIDATES];
    let seed = night * 92821 + 17;
    for (let i = pool.length - 1; i > 0; i--) {
      seed = (seed * 48271) % 2147483647;
      const j = seed % (i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const total = Math.min(count, pool.length);
    for (let i = 0; i < total; i++) {
      const pos = pool[i];
      // Multi-lobe sculpted 3D snowdrift mound (3 overlapping organic domes)
      const driftGroup = new THREE.Group();
      driftGroup.position.set(pos.x, 0, pos.z);
      driftGroup.rotation.y = (i * 1.37) % (Math.PI * 2);

      const mainLobe = new THREE.Mesh(this.driftGeoLarge, this.driftMat);
      mainLobe.position.set(0, 0.36, 0);
      mainLobe.castShadow = true;
      mainLobe.receiveShadow = true;
      driftGroup.add(mainLobe);

      const sideA = new THREE.Mesh(this.driftGeoMed, this.driftMat);
      sideA.position.set(1.05, 0.25, 0.38);
      sideA.castShadow = true;
      sideA.receiveShadow = true;
      driftGroup.add(sideA);

      const sideB = new THREE.Mesh(this.driftGeoSmall, this.driftMat);
      sideB.position.set(-1.1, 0.2, -0.32);
      sideB.castShadow = true;
      sideB.receiveShadow = true;
      driftGroup.add(sideB);

      this.group.add(driftGroup);
      const maxHp = 1.0 + Math.min(0.6, (night - 1) * 0.1);
      this.drifts.push({
        id: i,
        x: pos.x,
        z: pos.z,
        radius: 2.05,
        hp: maxHp,
        maxHp,
        mesh: driftGroup,
        cleared: false,
      });
    }
  }

  /**
   * Sweep snow along the line segment formed by the truck's angled plow blade.
   * Also pushes a light snow berm right outside the blade's trailing outer tip!
   */
  public plowLine(
    x0: number,
    z0: number,
    x1: number,
    z1: number,
    brushRadius: number,
    bermOutX: number,
    bermOutZ: number
  ): PlowResult {
    const N = this.gridSize;
    const data = this.imageData.data;
    const steps = Math.max(4, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.32));
    const cellRadius = Math.ceil((brushRadius / (WORLD_HALF_SIZE * 2)) * N);
    const rSq = brushRadius * brushRadius;

    let cellsCleared = 0;
    let snowRemovedVolume = 0;

    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const sx = x0 + (x1 - x0) * t;
      const sz = z0 + (z1 - z0) * t;
      const cgx = this.worldToGrid(sx);
      const cgz = this.worldToGrid(sz);

      for (let dz = -cellRadius; dz <= cellRadius; dz++) {
        const gz = cgz + dz;
        if (gz < 0 || gz >= N) continue;
        const wz = this.gridToWorld(gz);
        const diffZ = wz - sz;

        for (let dx = -cellRadius; dx <= cellRadius; dx++) {
          const gx = cgx + dx;
          if (gx < 0 || gx >= N) continue;
          const idx = gz * N + gx;
          if (this.roadMask[idx] === 0) continue;

          const prev = this.snowDepth[idx];
          if (prev <= 0.08) continue;

          const wx = this.gridToWorld(gx);
          const diffX = wx - sx;
          if (diffX * diffX + diffZ * diffZ > rSq) continue;

          this.snowDepth[idx] = 0;
          this.clearedRoadCells++;
          cellsCleared++;
          snowRemovedVolume += prev;
          this.writePixel(idx, data);
          this.textureDirty = true;
        }
      }
    }

    // Push a tiny crisp snow berm ridge at the outer right blade edge if we swept snow
    if (cellsCleared > 1) {
      const bgx = this.worldToGrid(bermOutX);
      const bgz = this.worldToGrid(bermOutZ);
      if (bgx >= 1 && bgx < N - 1 && bgz >= 1 && bgz < N - 1) {
        const bIdx = bgz * N + bgx;
        if (this.roadMask[bIdx] === 1 && this.snowDepth[bIdx] > 0.25) {
          this.snowDepth[bIdx] = Math.min(1.38, this.snowDepth[bIdx] + 0.14);
          this.writePixel(bIdx, data);
          this.textureDirty = true;
        }
      }
    }

    return {
      cellsCleared,
      snowRemovedVolume,
      newClearedPercent: this.getClearedPercent(),
    };
  }

  /**
   * Gentle snowfall re-dusting on Night 3+ so later nights feel like a lively alpine storm.
   * Only touches a sparse stochastic sample per tick (zero performance cost).
   */
  public applyGentleSnowfall(dt: number, refillRate: number): void {
    if (refillRate <= 0) return;
    const N = this.gridSize;
    const data = this.imageData.data;
    const samples = Math.floor(refillRate * dt * 1900);
    for (let i = 0; i < samples; i++) {
      const idx = Math.floor(Math.random() * N * N);
      if (this.roadMask[idx] === 0) continue;
      if (this.snowDepth[idx] <= 0.08) {
        this.snowDepth[idx] = 0.42;
        this.clearedRoadCells = Math.max(0, this.clearedRoadCells - 1);
        this.writePixel(idx, data);
        this.textureDirty = true;
      }
    }
  }

  public flushTextureIfDirty(): void {
    if (!this.textureDirty) return;
    this.ctx.putImageData(this.imageData, 0, 0);
    this.texture.needsUpdate = true;
    this.textureDirty = false;
  }

  public dispose(): void {
    this.snowPlaneGeo.dispose();
    this.snowMat.dispose();
    this.texture.dispose();
    this.driftGeoLarge.dispose();
    this.driftGeoMed.dispose();
    this.driftGeoSmall.dispose();
    this.driftMat.dispose();
  }
}
