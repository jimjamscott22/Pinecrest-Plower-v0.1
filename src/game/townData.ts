export interface RectZone {
  x: number; // center x
  z: number; // center z
  w: number; // width along X
  d: number; // depth along Z
}

export interface BuildingPlacement {
  id: string;
  kind: 'lodge' | 'bakery' | 'cottage' | 'garage' | 'clocktower' | 'inn';
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  rotY: number;
  roofColor: number;
  wallColor: number;
  hasChimney?: boolean;
  label?: string;
}

export interface LampPlacement {
  x: number;
  z: number;
  hasPointLight?: boolean;
}

export interface SnowmanPlacement {
  x: number;
  z: number;
  rotY: number;
}

// World playable bounds for the snow grid & truck driving boundary
export const WORLD_HALF_SIZE = 54;
export const SNOW_GRID_SIZE = 224; // 224x224 gives ~0.48m per cell — crisp trails & super fast updates

// Road network: clean alpine village loop + cross avenues + central Clock Tower Plaza + Garage Courtyard
// Designed with generous widths (8.5–10m) so power-drifting around corners feels awesome!
export const ROAD_RECTS: RectZone[] = [
  // Outer Main Street Ring
  { x: 0, z: -34, w: 78, d: 9.2 }, // North Pine Ridge Ave
  { x: 0, z: 34, w: 78, d: 9.2 },  // South Timberline Rd
  { x: -34, z: 0, w: 9.2, d: 77 }, // West Lantern St
  { x: 34, z: 0, w: 9.2, d: 77 },  // East Summit St

  // Central Cross Avenues connecting to Town Square
  { x: 0, z: 0, w: 74, d: 8.6 },   // East-West High Street
  { x: 0, z: 0, w: 8.6, d: 74 },   // North-South Clocktower Way

  // Central Town Square Plaza (around the Clock Tower island)
  { x: 0, z: 0, w: 23.5, d: 23.5 },

  // South-West Garage Depot Apron (truck starting courtyard)
  { x: -17, z: 24, w: 14, d: 13 },
];

// Central Clock Tower island (excluded from road so you drift cleanly around the plaza!)
export const ROAD_EXCLUSIONS: RectZone[] = [
  { x: 0, z: 0, w: 6.4, d: 6.4 },
];

export const TOWN_BUILDINGS: BuildingPlacement[] = [
  // Central Clock Tower Monument in Town Square
  {
    id: 'clock-tower',
    kind: 'clocktower',
    x: 0,
    z: 0,
    w: 5.0,
    d: 5.0,
    h: 11.5,
    rotY: 0,
    roofColor: 0x26354d,
    wallColor: 0x8b6b52,
  },
  // Pinecrest Garage Depot (SW inner block facing the courtyard)
  {
    id: 'garage-depot',
    kind: 'garage',
    x: -17,
    z: 14.5,
    w: 11.5,
    d: 7.4,
    h: 5.2,
    rotY: 0,
    roofColor: 0x3b485c,
    wallColor: 0x8c3a32,
    hasChimney: true,
    label: 'GARAGE',
  },
  // North-West Inner Block: Cozy Alpine Bakery & Timber Cottage
  {
    id: 'nw-bakery',
    kind: 'bakery',
    x: -18,
    z: -16,
    w: 10.5,
    d: 8.2,
    h: 5.4,
    rotY: 0,
    roofColor: 0x5c2f2d,
    wallColor: 0xd9c2a3,
    hasChimney: true,
  },
  {
    id: 'nw-cottage',
    kind: 'cottage',
    x: -20,
    z: -25.5,
    w: 7.2,
    d: 6.2,
    h: 4.5,
    rotY: Math.PI / 2,
    roofColor: 0x2e4652,
    wallColor: 0x7d583c,
    hasChimney: true,
  },
  // North-East Inner Block: Grand Pinecrest Inn (A-frame Lodge)
  {
    id: 'ne-lodge',
    kind: 'lodge',
    x: 19,
    z: -18.5,
    w: 11.6,
    d: 9.8,
    h: 7.2,
    rotY: 0,
    roofColor: 0x233847,
    wallColor: 0x6f4b32,
    hasChimney: true,
  },
  // South-East Inner Block: Starlight Tavern & Cottage
  {
    id: 'se-inn',
    kind: 'inn',
    x: 19,
    z: 18,
    w: 11.2,
    d: 8.6,
    h: 5.8,
    rotY: Math.PI,
    roofColor: 0x4b302e,
    wallColor: 0xcbb08c,
    hasChimney: true,
  },
  // Outer Perimeter Cabins overlooking the roads (cozy village backdrop)
  {
    id: 'north-lodge-1',
    kind: 'lodge',
    x: -16,
    z: -45,
    w: 10.2,
    d: 8.4,
    h: 6.6,
    rotY: 0,
    roofColor: 0x273c4f,
    wallColor: 0x734e35,
    hasChimney: true,
  },
  {
    id: 'north-cottage-2',
    kind: 'cottage',
    x: 15,
    z: -45,
    w: 8.6,
    d: 7.0,
    h: 4.8,
    rotY: 0,
    roofColor: 0x52312e,
    wallColor: 0xcbb495,
    hasChimney: true,
  },
  {
    id: 'east-cottage-1',
    kind: 'bakery',
    x: 45,
    z: -16,
    w: 8.4,
    d: 9.2,
    h: 5.2,
    rotY: -Math.PI / 2,
    roofColor: 0x2e4554,
    wallColor: 0xd4be9e,
    hasChimney: true,
  },
  {
    id: 'east-cottage-2',
    kind: 'cottage',
    x: 45,
    z: 18,
    w: 8.0,
    d: 7.4,
    h: 4.7,
    rotY: -Math.PI / 2,
    roofColor: 0x5b332d,
    wallColor: 0x7a5539,
    hasChimney: true,
  },
  {
    id: 'west-lodge-1',
    kind: 'lodge',
    x: -45.5,
    z: -14,
    w: 8.8,
    d: 9.6,
    h: 6.2,
    rotY: Math.PI / 2,
    roofColor: 0x243b49,
    wallColor: 0x6b472f,
    hasChimney: true,
  },
  {
    id: 'west-cottage-2',
    kind: 'cottage',
    x: -45,
    z: 16,
    w: 7.8,
    d: 7.4,
    h: 4.6,
    rotY: Math.PI / 2,
    roofColor: 0x4f322f,
    wallColor: 0xcab292,
    hasChimney: true,
  },
  {
    id: 'south-cottage-1',
    kind: 'cottage',
    x: 17,
    z: 45,
    w: 8.8,
    d: 7.2,
    h: 4.9,
    rotY: Math.PI,
    roofColor: 0x2e4252,
    wallColor: 0x7b563a,
    hasChimney: true,
  },
  {
    id: 'south-cottage-2',
    kind: 'inn',
    x: -17,
    z: 45.5,
    w: 9.6,
    d: 7.6,
    h: 5.3,
    rotY: Math.PI,
    roofColor: 0x5a312c,
    wallColor: 0xd3bc9c,
    hasChimney: true,
  },
];

// Wrought-iron village streetlamps with selective real PointLights (budgeted <= 8 real point lights)
export const STREET_LAMPS: LampPlacement[] = [
  // Town Square corners (4 real warm PointLights)
  { x: -13.2, z: -13.2, hasPointLight: true },
  { x: 13.2, z: -13.2, hasPointLight: true },
  { x: -13.2, z: 13.2, hasPointLight: true },
  { x: 13.2, z: 13.2, hasPointLight: true },
  // Outer intersections (4 real warm PointLights)
  { x: -28.2, z: -28.2, hasPointLight: true },
  { x: 28.2, z: -28.2, hasPointLight: true },
  { x: -28.2, z: 28.2, hasPointLight: true },
  { x: 28.2, z: 28.2, hasPointLight: true },
  // Additional decorative warm-glow lamps (emissive + radial ground light pool, zero extra light cost)
  { x: -6.2, z: -28.5 },
  { x: 6.2, z: -28.5 },
  { x: -6.2, z: 28.5 },
  { x: 6.2, z: 28.5 },
  { x: -28.5, z: -6.2 },
  { x: -28.5, z: 6.2 },
  { x: 28.5, z: -6.2 },
  { x: 28.5, z: 6.2 },
  { x: -10.5, z: 26.5 },
  { x: -24.5, z: 26.5 },
];

// Playful town snowmen placed along lawns & plaza edges
export const TOWN_SNOWMEN: SnowmanPlacement[] = [
  { x: -9.8, z: -10.4, rotY: 0.6 },
  { x: 10.2, z: 10.2, rotY: -2.2 },
  { x: -25.2, z: 14.2, rotY: 0.4 },
  { x: 25.5, z: -10.8, rotY: -1.3 },
  { x: 11.4, z: -27.2, rotY: 2.6 },
  { x: -11.4, z: 27.2, rotY: -0.5 },
];

// Candidate spawn points for 3D sculpted packed snowdrifts along roads
export const DRIFT_SPAWN_CANDIDATES: { x: number; z: number }[] = [
  { x: -21, z: -34 },
  { x: 0, z: -34 },
  { x: 22, z: -34 },
  { x: 34, z: -20 },
  { x: 34, z: 0 },
  { x: 34, z: 21 },
  { x: 20, z: 34 },
  { x: 0, z: 34 },
  { x: -25, z: 34 },
  { x: -34, z: 19 },
  { x: -34, z: -2 },
  { x: -34, z: -21 },
  { x: -19, z: 0 },
  { x: 20, z: 0 },
  { x: 0, z: -19 },
  { x: 0, z: 20 },
  { x: -8.5, z: -8.5 },
  { x: 8.5, z: -8.5 },
  { x: 8.5, z: 8.5 },
  { x: -8.5, z: 8.5 },
  { x: 34, z: -34 },
  { x: -34, z: -34 },
  { x: 34, z: 34 },
];

export const TRUCK_SPAWN = {
  x: -17,
  z: 24.5,
  rotY: Math.PI / 2, // Facing East toward Clocktower Way
};

export function isPointInRect(x: number, z: number, r: RectZone, margin = 0): boolean {
  return (
    Math.abs(x - r.x) <= r.w * 0.5 + margin &&
    Math.abs(z - r.z) <= r.d * 0.5 + margin
  );
}

export function isPointOnRoad(x: number, z: number, margin = 0): boolean {
  for (let i = 0; i < ROAD_EXCLUSIONS.length; i++) {
    if (isPointInRect(x, z, ROAD_EXCLUSIONS[i], -margin)) {
      return false;
    }
  }
  for (let i = 0; i < ROAD_RECTS.length; i++) {
    if (isPointInRect(x, z, ROAD_RECTS[i], margin)) {
      return true;
    }
  }
  return false;
}

export interface AabbCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function getBuildingColliders(): AabbCollider[] {
  return TOWN_BUILDINGS.map((b) => {
    const rotated = Math.abs(Math.sin(b.rotY)) > 0.7;
    const hw = (rotated ? b.d : b.w) * 0.5 + 0.35;
    const hd = (rotated ? b.w : b.d) * 0.5 + 0.35;
    return {
      minX: b.x - hw,
      maxX: b.x + hw,
      minZ: b.z - hd,
      maxZ: b.z + hd,
    };
  });
}
