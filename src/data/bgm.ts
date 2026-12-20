import type { AmbientOption, BgmTrack } from '../types/game';

export const AMBIENT_OPTIONS: AmbientOption[] = [
  { id: 'off', name: '關閉', icon: '○' },
  { id: 'stream', name: '流水', icon: '🌊' },
  { id: 'rain', name: '細雨', icon: '🌧' },
  { id: 'deep', name: '深海', icon: '◉' },
];

/**
 * 未來新增實體 BGM 音檔的方式：
 * 1. 將 MP3 / OGG 放到 public/audio/ 底下（例如 public/audio/zen_garden.mp3）
 * 2. 在此陣列新增一筆物件並設定 url: './audio/zen_garden.mp3' 即可自動出現在選單中
 */
export const BGM_TRACKS: BgmTrack[] = [
  {
    id: 'off',
    name: '關閉',
    desc: '僅保留環境音與釣魚音效',
  },
  {
    id: 'zen_pentatonic',
    name: '墨池古韻',
    desc: '內建五聲音階空靈撥弦循環',
  },
  {
    id: 'night_cyber',
    name: '午夜光波',
    desc: '內建柔和賽博氛圍合成墊音',
  },
  {
    id: 'custom_local',
    name: '自訂音樂',
    desc: '載入裝置上的 MP3 / WAV / OGG 音檔循環播放',
  },
];
