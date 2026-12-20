import type { Bait } from '../types/game';

export const BAITS: Bait[] = [
  {
    id: 'rice',
    name: '基礎米餌',
    infinite: true,
    color: '#22d3ee',
    desc: '免費無限・可釣起普通與稀有魚',
    weights: { common: 74, rare: 23, epic: 3, mythic: 0 },
  },
  {
    id: 'algae',
    name: '螢光藻餌',
    infinite: false,
    color: '#34d399',
    desc: '魚塘產出・大幅提升稀有魚出現率',
    weights: { common: 22, rare: 58, epic: 18, mythic: 2 },
  },
  {
    id: 'stardust',
    name: '星塵光餌',
    infinite: false,
    color: '#e879f9',
    desc: '魚塘產出・吸引史詩與稀有光譜魚',
    weights: { common: 5, rare: 35, epic: 48, mythic: 12 },
  },
  {
    id: 'void',
    name: '虛空虹餌',
    infinite: false,
    color: '#fbbf24',
    desc: '魚塘珍稀產出・高機率召喚神話級 RGB 魚',
    weights: { common: 0, rare: 12, epic: 48, mythic: 40 },
  },
];
