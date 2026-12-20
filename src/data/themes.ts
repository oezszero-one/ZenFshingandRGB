import type { PondTheme, PondThemeId } from '../types/game';

export const POND_THEMES: PondTheme[] = [
  {
    id: 'midnight_ink',
    name: '午夜墨池',
    cost: 0,
    accent: '#22d3ee',
    desc: '經典深墨午夜藍與微光塵粒',
    bgInner: '#0d1730',
    bgMid: '#050914',
    bgOuter: '#020409',
    previewGradient: 'radial-gradient(circle at 40% 35%, #163059, #050914 70%)',
  },
  {
    id: 'karesansui',
    name: '墨色枯山水',
    cost: 120,
    accent: '#e2c07d',
    desc: '同心禪意砂紋與金繼流光',
    bgInner: '#1b1d24',
    bgMid: '#0e1015',
    bgOuter: '#06070a',
    previewGradient: 'radial-gradient(circle at 50% 50%, #2f2c25, #0e1015 72%)',
  },
  {
    id: 'deep_aurora',
    name: '深海極光',
    cost: 260,
    accent: '#2dd4bf',
    desc: '流動翠青與紫曜極光緞帶',
    bgInner: '#07242c',
    bgMid: '#04101a',
    bgOuter: '#02060c',
    previewGradient: 'linear-gradient(135deg, #064e4b, #1e1b4b 60%, #02060c)',
  },
  {
    id: 'cyber_sakura',
    name: '賽博櫻花池',
    cost: 450,
    accent: '#f472b6',
    desc: '夜櫻霓虹花瓣與暮紫倒影',
    bgInner: '#24112c',
    bgMid: '#100718',
    bgOuter: '#06020a',
    previewGradient: 'radial-gradient(circle at 60% 30%, #4a154b, #100718 72%)',
  },
];

export function getThemeById(id: PondThemeId): PondTheme {
  return POND_THEMES.find((t) => t.id === id) ?? POND_THEMES[0];
}
