export type GamePhase =
  | 'title'
  | 'playing'
  | 'paused'
  | 'summary'
  | 'shop'
  | 'gameover';

export type UpgradeKey =
  | 'bladeWidth'
  | 'heatedBlade'
  | 'turboEngine'
  | 'driftTires'
  | 'airHorn';

export type HornStyle = 'classic' | 'alpine' | 'sleigh';

export interface UpgradeLevels {
  bladeWidth: number;
  heatedBlade: number;
  turboEngine: number;
  driftTires: number;
  airHorn: number;
}

export interface CareerRecords {
  highestNight: number;
  bestShiftScore: number;
  bestCombo: number;
  totalDriftsSmashed: number;
}

export interface CareerState {
  night: number;
  coins: number;
  upgrades: UpgradeLevels;
  activeHorn: HornStyle;
  records: CareerRecords;
  hasStarted: boolean;
}

export interface NightConfig {
  night: number;
  title: string;
  durationSec: number;
  quotaPercent: number;
  snowfallIntensity: number; // visual falling snow speed/amount
  refillRate: number; // gentle snow re-accumulation on later nights
  driftCount: number; // packed 3D snowdrifts
  coinMultiplier: number;
}

export interface UpgradeSpec {
  key: UpgradeKey;
  name: string;
  shortDesc: string;
  maxLevel: number;
  costs: number[];
  effectLabel: (level: number) => string;
  nextEffectLabel: (level: number) => string;
}

export interface FloatingPopup {
  id: number;
  text: string;
  subtext?: string;
  screenX: number;
  screenY: number;
  tone: 'amber' | 'ice' | 'ember';
}

export interface ShiftSummaryData {
  night: number;
  nightTitle: string;
  passed: boolean;
  clearedPercent: number;
  quotaPercent: number;
  timeBonusCoins: number;
  quotaBonusCoins: number;
  plowedCoins: number;
  comboCoins: number;
  totalEarnedCoins: number;
  highestCombo: number;
  driftsSmashed: number;
  perfectClear: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  night: number;
  nightTitle: string;
  timeRemaining: number;
  durationSec: number;
  clearedPercent: number;
  quotaPercent: number;
  coins: number;
  shiftCoins: number;
  speedKmh: number;
  turboFuel: number; // 0..1
  turboActive: boolean;
  isDrifting: boolean;
  comboMultiplier: number; // 1..8
  comboPoints: number;
  comboTimerRatio: number; // 0..1 grace bar
  driftsRemaining: number;
  driftsTotal: number;
  wideZoom: boolean;
  muted: boolean;
  heatedBladeActive: boolean;
  activeHorn: HornStyle;
  hornLevel: number;
}

export const UPGRADE_SPECS: UpgradeSpec[] = [
  {
    key: 'bladeWidth',
    name: 'Wide Steel Blade',
    shortDesc: 'Expands the curved front moldboard to clear wider swaths in every pass.',
    maxLevel: 4,
    costs: [90, 175, 290, 440],
    effectLabel: (lv) => `${(3.6 + lv * 0.65).toFixed(1)}m swath`,
    nextEffectLabel: (lv) => `${(3.6 + (lv + 1) * 0.65).toFixed(1)}m swath`,
  },
  {
    key: 'heatedBlade',
    name: 'Heated Blade Edge',
    shortDesc: 'Mounts a glowing ember bar that slices through packed drifts with steam.',
    maxLevel: 3,
    costs: [120, 240, 410],
    effectLabel: (lv) =>
      lv === 0 ? 'Standard steel' : `${lv * 30}% drift melt`,
    nextEffectLabel: (lv) => `${(lv + 1) * 30}% drift melt`,
  },
  {
    key: 'turboEngine',
    name: 'Turbo Boost Engine',
    shortDesc: 'Upgrades top speed, turbo fuel capacity, and exhaust burst recharge.',
    maxLevel: 4,
    costs: [100, 195, 320, 480],
    effectLabel: (lv) => `${52 + lv * 7} km/h max`,
    nextEffectLabel: (lv) => `${52 + (lv + 1) * 7} km/h max`,
  },
  {
    key: 'driftTires',
    name: 'Studded Drift Tires',
    shortDesc: 'Sharpens corner drift control and builds Drift Combo multipliers faster.',
    maxLevel: 4,
    costs: [95, 185, 310, 460],
    effectLabel: (lv) => `x${4 + lv} max combo`,
    nextEffectLabel: (lv) => `x${4 + lv + 1} max combo`,
  },
  {
    key: 'airHorn',
    name: 'Playful Air Horn',
    shortDesc: 'Unlocks festive village horn tunes and boosts coin sparkle on plowed snow.',
    maxLevel: 3,
    costs: [75, 160, 280],
    effectLabel: (lv) =>
      lv === 0
        ? 'Brass Horn'
        : lv === 1
          ? 'Alpine Chime · +12% coins'
          : lv === 2
            ? 'Sleigh Bells · +24% coins'
            : 'All Tunes · +38% coins',
    nextEffectLabel: (lv) =>
      lv === 0
        ? 'Alpine Chime · +12% coins'
        : lv === 1
          ? 'Sleigh Bells · +24% coins'
          : 'Master Bonus · +38% coins',
  },
];

export const HORN_OPTIONS: {
  id: HornStyle;
  label: string;
  requiredLevel: number;
}[] = [
  { id: 'classic', label: 'Brass Two-Tone', requiredLevel: 0 },
  { id: 'alpine', label: 'Alpine Chime', requiredLevel: 1 },
  { id: 'sleigh', label: 'Sleigh Fanfare', requiredLevel: 2 },
];

const NIGHT_TITLES = [
  'First Flurries',
  'Lantern Drift',
  'Starlight Squall',
  'Timberline Gust',
  'Frostbite Ridge',
  'Midnight Blizzard',
  'Alpine Whiteout',
];

export function getNightConfig(night: number): NightConfig {
  const n = Math.max(1, night);
  const title =
    NIGHT_TITLES[Math.min(n - 1, NIGHT_TITLES.length - 1)] +
    (n > NIGHT_TITLES.length ? ` ${n - NIGHT_TITLES.length + 1}` : '');
  return {
    night: n,
    title,
    durationSec: Math.min(135, 95 + (n - 1) * 6),
    quotaPercent: Math.min(88, 68 + (n - 1) * 3.5),
    snowfallIntensity: Math.min(2.2, 0.85 + (n - 1) * 0.22),
    refillRate: n <= 2 ? 0 : Math.min(0.011, (n - 2) * 0.0024),
    driftCount: Math.min(22, 7 + (n - 1) * 3),
    coinMultiplier: 1 + (n - 1) * 0.14,
  };
}

export function createDefaultCareer(): CareerState {
  return {
    night: 1,
    coins: 0,
    upgrades: {
      bladeWidth: 0,
      heatedBlade: 0,
      turboEngine: 0,
      driftTires: 0,
      airHorn: 0,
    },
    activeHorn: 'classic',
    records: {
      highestNight: 0,
      bestShiftScore: 0,
      bestCombo: 1,
      totalDriftsSmashed: 0,
    },
    hasStarted: false,
  };
}

const STORAGE_KEY = 'pinecrest_plow_career_v1';

export function loadCareerState(): CareerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultCareer();
    const parsed = JSON.parse(raw) as Partial<CareerState>;
    const defaults = createDefaultCareer();
    return {
      night: typeof parsed.night === 'number' && parsed.night >= 1 ? parsed.night : 1,
      coins: typeof parsed.coins === 'number' && parsed.coins >= 0 ? Math.floor(parsed.coins) : 0,
      upgrades: {
        bladeWidth: Math.min(4, Math.max(0, parsed.upgrades?.bladeWidth ?? 0)),
        heatedBlade: Math.min(3, Math.max(0, parsed.upgrades?.heatedBlade ?? 0)),
        turboEngine: Math.min(4, Math.max(0, parsed.upgrades?.turboEngine ?? 0)),
        driftTires: Math.min(4, Math.max(0, parsed.upgrades?.driftTires ?? 0)),
        airHorn: Math.min(3, Math.max(0, parsed.upgrades?.airHorn ?? 0)),
      },
      activeHorn:
        parsed.activeHorn === 'alpine' || parsed.activeHorn === 'sleigh'
          ? parsed.activeHorn
          : 'classic',
      records: {
        highestNight: parsed.records?.highestNight ?? 0,
        bestShiftScore: parsed.records?.bestShiftScore ?? 0,
        bestCombo: parsed.records?.bestCombo ?? 1,
        totalDriftsSmashed: parsed.records?.totalDriftsSmashed ?? 0,
      },
      hasStarted: Boolean(parsed.hasStarted),
    };
  } catch {
    return createDefaultCareer();
  }
}

export function saveCareerState(state: CareerState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted frames
  }
}

export function resetCareerState(): CareerState {
  const fresh = createDefaultCareer();
  saveCareerState(fresh);
  return fresh;
}
