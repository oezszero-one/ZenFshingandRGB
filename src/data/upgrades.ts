import type { AutoFeedStat, FeedStat, SensorStat, UpgradeDef } from '../types/game';

export const SENSOR_LEVELS: SensorStat[] = [
  { radius: 42, hold: 1.0 },
  { radius: 46, hold: 0.94 },
  { radius: 50, hold: 0.88 },
  { radius: 54, hold: 0.82 },
  { radius: 58, hold: 0.77 },
  { radius: 62, hold: 0.72 },
];

export const POND_CAPS: number[] = [4, 6, 8, 10, 12, 16];

export const FEED_LEVELS: FeedStat[] = [
  { dropRate: 0.55, voidChance: 0.1 },
  { dropRate: 0.62, voidChance: 0.15 },
  { dropRate: 0.69, voidChance: 0.2 },
  { dropRate: 0.76, voidChance: 0.25 },
  { dropRate: 0.82, voidChance: 0.3 },
  { dropRate: 0.88, voidChance: 0.35 },
];

export const AUTO_FEED_LEVELS: AutoFeedStat[] = [
  { intervalSec: 0, coinsPerFishPerHour: 0, offlineBaitChancePerCycle: 0 },
  { intervalSec: 18, coinsPerFishPerHour: 8, offlineBaitChancePerCycle: 0.12 },
  { intervalSec: 13, coinsPerFishPerHour: 13, offlineBaitChancePerCycle: 0.2 },
  { intervalSec: 9, coinsPerFishPerHour: 19, offlineBaitChancePerCycle: 0.28 },
  { intervalSec: 6, coinsPerFishPerHour: 26, offlineBaitChancePerCycle: 0.36 },
];

export const UPGRADES: UpgradeDef[] = [
  {
    key: 'sensor',
    title: '感應校準',
    icon: '◎',
    accent: '#22d3ee',
    desc: '放大目標光環判定半徑，並縮短穩定停留所需秒數',
    maxLevel: 5,
    costs: [35, 75, 135, 220, 340],
    statLabel: (lv) => {
      const s = SENSOR_LEVELS[Math.min(lv, SENSOR_LEVELS.length - 1)];
      return `半徑 ${s.radius}px ・ 停留 ${s.hold.toFixed(2)}s`;
    },
  },
  {
    key: 'pond',
    title: '魚塘擴建',
    icon: '◈',
    accent: '#34d399',
    desc: '擴充靈魚棲息空間，容納更多高稀有與異色光譜魚',
    maxLevel: 5,
    costs: [45, 95, 170, 280, 440],
    statLabel: (lv) => `容量 ${POND_CAPS[Math.min(lv, POND_CAPS.length - 1)]} 尾`,
  },
  {
    key: 'feed',
    title: '靈餌萃取',
    icon: '✦',
    accent: '#e879f9',
    desc: '提升餵魚時掉落特殊魚餌的機率與虛空虹餌佔比',
    maxLevel: 5,
    costs: [40, 85, 155, 260, 400],
    statLabel: (lv) => {
      const f = FEED_LEVELS[Math.min(lv, FEED_LEVELS.length - 1)];
      return `產出 ${Math.round(f.dropRate * 100)}% ・ 虛空權重 ${Math.round(f.voidChance * 100)}%`;
    },
  },
  {
    key: 'autoFeed',
    title: '自動靈餵',
    icon: '∞',
    accent: '#fbbf24',
    desc: '魚塘定時自動投餌，並解鎖離線靜心金幣與特殊餌收益',
    maxLevel: 4,
    costs: [65, 140, 260, 450],
    statLabel: (lv) => {
      const a = AUTO_FEED_LEVELS[Math.min(lv, AUTO_FEED_LEVELS.length - 1)];
      return a.intervalSec === 0
        ? '尚未啟用自動餵食與離線收益'
        : `每 ${a.intervalSec}s 自動投餌 ・ 離線 ${a.coinsPerFishPerHour} 金幣/尾/時`;
    },
  },
];
