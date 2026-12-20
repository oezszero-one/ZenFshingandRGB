export type TabId = 'fishing' | 'pond' | 'dex' | 'upgrades';

export type FishingPhase = 'IDLE' | 'WAITING' | 'REELING' | 'RESULT';

export type Rarity = 'common' | 'rare' | 'epic' | 'mythic';

export type DriftPattern =
  | 'gentle'
  | 'orbit'
  | 'pulse'
  | 'counter'
  | 'figure8'
  | 'vortex';

export type FishBodyType =
  | 'koi'
  | 'glass'
  | 'bream'
  | 'jellyfish'
  | 'betta'
  | 'goldfish'
  | 'eel'
  | 'nautilus'
  | 'arowana'
  | 'whale'
  | 'lantern'
  | 'seahorse'
  | 'manta'
  | 'dragon';

export type TargetShape = 'circle' | 'oval' | 'diamond' | 'hexagon' | 'star';

export type AmbientType = 'off' | 'stream' | 'rain' | 'deep';

export type BgmTrackId = 'off' | 'zen_pentatonic' | 'night_cyber' | 'custom_local';

export interface BgmTrack {
  id: string;
  name: string;
  desc: string;
  /** 若為未來放到 public/audio/*.mp3 的外部音檔，填入相對路徑例如 './audio/zen.mp3' */
  url?: string;
}

export interface AmbientOption {
  id: AmbientType;
  name: string;
  icon: string;
}

export type BaitId = 'rice' | 'algae' | 'stardust' | 'void';

export type UpgradeKey = 'sensor' | 'pond' | 'feed' | 'autoFeed';

export type PondThemeId =
  | 'midnight_ink'
  | 'karesansui'
  | 'deep_aurora'
  | 'cyber_sakura';

export type PondDecorId = 'lotus' | 'lanterns' | 'bamboo';

export interface PondDecor {
  id: PondDecorId;
  name: string;
  cost: number;
  accent: string;
  desc: string;
}

export interface Bait {
  id: BaitId;
  name: string;
  infinite: boolean;
  color: string;
  desc: string;
  weights: Record<Rarity, number>;
}

export interface Species {
  id: string;
  name: string;
  rarity: Rarity;
  rarityLabel: string;
  bodyType: FishBodyType;
  driftPattern: DriftPattern;
  driftLabel: string;
  targetShape: TargetShape;
  targetShapeLabel: string;
  targetScale: number;
  baitHint: string;
  lore: string;
  stages: number;
  driftAmp: number;
  driftSpeed: number;
  minSize: number;
  maxSize: number;
  baseValue: number;
  colors: string[];
}

export interface UpgradeDef {
  key: UpgradeKey;
  title: string;
  icon: string;
  accent: string;
  desc: string;
  maxLevel: number;
  costs: number[];
  statLabel: (level: number) => string;
}

export interface PondTheme {
  id: PondThemeId;
  name: string;
  cost: number;
  accent: string;
  desc: string;
  bgInner: string;
  bgMid: string;
  bgOuter: string;
  previewGradient: string;
}

export interface PondFishItem {
  uid: string;
  speciesId: string;
  size: string;
  value: number;
  isShiny: boolean;
}

export interface DexRecord {
  count: number;
  maxSize: number;
  shiny: boolean;
  nickname?: string;
}

export interface SettingsData {
  sfx: boolean;
  sfxVolume: number;
  noise: boolean; // 向下相容舊存檔
  ambient: AmbientType;
  bgm: string;
  bgmVolume: number;
  vibe: boolean;
  dexOpacity: number; // 0.4 ~ 0.98
}

export interface SaveData {
  coins: number;
  baits: Record<Exclude<BaitId, 'rice'>, number>;
  pond: PondFishItem[];
  dex: Record<string, DexRecord>;
  upgrades: Record<UpgradeKey, number>;
  unlockedThemes: PondThemeId[];
  activeTheme: PondThemeId;
  unlockedDecors: PondDecorId[];
  activeDecors: PondDecorId[];
  settings: SettingsData;
  lastActiveAt: number;
}

export interface SwimFish {
  uid: string;
  species: Species;
  isShiny: boolean;
  x: number;
  y: number;
  angle: number;
  speed: number;
  phase: number;
  size: number;
  trail: Array<{ x: number; y: number }>;
}

export interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  color: string;
  lineWidth: number;
  alpha: number;
}

export interface Pellet {
  x: number;
  y: number;
  r: number;
  phase: number;
}

export interface BaitOrb {
  x: number;
  y: number;
  r: number;
  color: string;
  life: number;
}

export interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
}

export interface CaughtResult {
  species: Species;
  size: string;
  value: number;
  isNew: boolean;
  isRecord: boolean;
  isShiny: boolean;
}

export interface OfflineReward {
  elapsedSec: number;
  coins: number;
  baits: Partial<Record<Exclude<BaitId, 'rice'>, number>>;
}

export interface SensorStat {
  radius: number;
  hold: number;
}

export interface FeedStat {
  dropRate: number;
  voidChance: number;
}

export interface AutoFeedStat {
  intervalSec: number;
  coinsPerFishPerHour: number;
  offlineBaitChancePerCycle: number;
}
