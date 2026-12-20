import { CONFIG, SAVE_KEY } from '../data/config';
import { getSpeciesById } from '../data/species';
import { getThemeById } from '../data/themes';
import {
  AUTO_FEED_LEVELS,
  FEED_LEVELS,
  POND_CAPS,
  SENSOR_LEVELS,
} from '../data/upgrades';
import type {
  AmbientType,
  AutoFeedStat,
  BaitId,
  FeedStat,
  OfflineReward,
  PondTheme,
  SaveData,
  SensorStat,
} from '../types/game';

export function createDefaultSave(): SaveData {
  return {
    coins: 40,
    baits: { algae: 2, stardust: 1, void: 1 },
    pond: [
      {
        uid: 'init_1',
        speciesId: 'ink_koi',
        size: '24.6',
        value: 16,
        isShiny: false,
      },
    ],
    dex: {
      ink_koi: { count: 1, maxSize: 24.6, shiny: false },
    },
    upgrades: { sensor: 0, pond: 0, feed: 0, autoFeed: 0 },
    unlockedThemes: ['midnight_ink'],
    activeTheme: 'midnight_ink',
    unlockedDecors: ['lotus'],
    activeDecors: ['lotus'],
    settings: {
      sfx: true,
      sfxVolume: 0.85,
      noise: false,
      ambient: 'off',
      bgm: 'off',
      bgmVolume: 0.45,
      vibe: true,
      dexOpacity: 0.86,
    },
    lastActiveAt: Date.now(),
  };
}

let currentSave: SaveData = createDefaultSave();

export function getSave(): SaveData {
  return currentSave;
}

export function loadSave(): SaveData {
  const def = createDefaultSave();
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      const parsedSettings = parsed.settings ?? ({} as Partial<SaveData['settings']>);
      const migratedAmbient: AmbientType =
        parsedSettings.ambient ?? (parsedSettings.noise ? 'stream' : 'off');
      const clampedOpacity =
        typeof parsedSettings.dexOpacity === 'number'
          ? Math.max(0.4, Math.min(0.98, parsedSettings.dexOpacity))
          : def.settings.dexOpacity;

      currentSave = {
        ...def,
        ...parsed,
        baits: { ...def.baits, ...(parsed.baits ?? {}) },
        dex: parsed.dex && typeof parsed.dex === 'object' ? parsed.dex : def.dex,
        pond: Array.isArray(parsed.pond) ? parsed.pond : def.pond,
        upgrades: { ...def.upgrades, ...(parsed.upgrades ?? {}) },
        unlockedThemes:
          Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length > 0
            ? Array.from(new Set(['midnight_ink', ...parsed.unlockedThemes]))
            : def.unlockedThemes,
        activeTheme: parsed.activeTheme ?? def.activeTheme,
        unlockedDecors:
          Array.isArray(parsed.unlockedDecors) && parsed.unlockedDecors.length > 0
            ? Array.from(new Set(['lotus', ...parsed.unlockedDecors]))
            : def.unlockedDecors,
        activeDecors: Array.isArray(parsed.activeDecors)
          ? parsed.activeDecors
          : def.activeDecors,
        settings: {
          ...def.settings,
          ...parsedSettings,
          ambient: migratedAmbient,
          noise: migratedAmbient !== 'off',
          sfxVolume:
            typeof parsedSettings.sfxVolume === 'number'
              ? Math.max(0, Math.min(1, parsedSettings.sfxVolume))
              : def.settings.sfxVolume,
          bgm: typeof parsedSettings.bgm === 'string' ? parsedSettings.bgm : def.settings.bgm,
          bgmVolume:
            typeof parsedSettings.bgmVolume === 'number'
              ? Math.max(0, Math.min(1, parsedSettings.bgmVolume))
              : def.settings.bgmVolume,
          dexOpacity: clampedOpacity,
        },
        lastActiveAt:
          typeof parsed.lastActiveAt === 'number' ? parsed.lastActiveAt : Date.now(),
      };
      if (!currentSave.unlockedThemes.includes(currentSave.activeTheme)) {
        currentSave.activeTheme = 'midnight_ink';
      }
    } else {
      currentSave = def;
    }
  } catch {
    currentSave = def;
  }
  return currentSave;
}

export function persistSave(): void {
  currentSave.lastActiveAt = Date.now();
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(currentSave));
  } catch {
    // 忽略隱私模式或儲存空間不足錯誤
  }
}

export function resetSave(): SaveData {
  currentSave = createDefaultSave();
  persistSave();
  return currentSave;
}

export function setSpeciesNickname(speciesId: string, nickname: string): void {
  const rec = currentSave.dex[speciesId];
  if (!rec) return;
  const trimmed = nickname.trim().slice(0, 12);
  if (trimmed) {
    rec.nickname = trimmed;
  } else {
    delete rec.nickname;
  }
  persistSave();
}

export function getSpeciesDisplayName(speciesId: string): string {
  const rec = currentSave.dex[speciesId];
  if (rec?.nickname?.trim()) return rec.nickname.trim();
  return getSpeciesById(speciesId).name;
}

export function getSensorStat(): SensorStat {
  const lv = Math.min(currentSave.upgrades.sensor ?? 0, SENSOR_LEVELS.length - 1);
  return SENSOR_LEVELS[lv];
}

export function getPondCap(): number {
  const lv = Math.min(currentSave.upgrades.pond ?? 0, POND_CAPS.length - 1);
  return POND_CAPS[lv];
}

export function getFeedStat(): FeedStat {
  const lv = Math.min(currentSave.upgrades.feed ?? 0, FEED_LEVELS.length - 1);
  return FEED_LEVELS[lv];
}

export function getAutoFeedStat(): AutoFeedStat {
  const lv = Math.min(currentSave.upgrades.autoFeed ?? 0, AUTO_FEED_LEVELS.length - 1);
  return AUTO_FEED_LEVELS[lv];
}

export function getActiveTheme(): PondTheme {
  return getThemeById(currentSave.activeTheme);
}

export function claimOfflineRewards(): OfflineReward | null {
  const now = Date.now();
  const autoStat = getAutoFeedStat();
  const elapsedSec = Math.floor((now - (currentSave.lastActiveAt || now)) / 1000);

  if (
    autoStat.intervalSec <= 0 ||
    currentSave.pond.length === 0 ||
    elapsedSec < CONFIG.OFFLINE_MIN_SEC
  ) {
    currentSave.lastActiveAt = now;
    return null;
  }

  const clampedSec = Math.min(elapsedSec, CONFIG.OFFLINE_CAP_SEC);
  const hours = clampedSec / 3600;
  const coins = Math.max(
    1,
    Math.round(currentSave.pond.length * autoStat.coinsPerFishPerHour * hours),
  );

  const cycles = Math.min(32, Math.floor(clampedSec / 900));
  const feedStat = getFeedStat();
  const baits: Partial<Record<Exclude<BaitId, 'rice'>, number>> = {};

  for (let i = 0; i < cycles; i++) {
    if (Math.random() < autoStat.offlineBaitChancePerCycle) {
      const roll = Math.random();
      let key: Exclude<BaitId, 'rice'> = 'algae';
      if (roll < feedStat.voidChance * 0.45) {
        key = 'void';
      } else if (roll < feedStat.voidChance + 0.3) {
        key = 'stardust';
      }
      baits[key] = (baits[key] ?? 0) + 1;
      currentSave.baits[key] = (currentSave.baits[key] ?? 0) + 1;
    }
  }

  currentSave.coins += coins;
  currentSave.lastActiveAt = now;
  persistSave();

  return { elapsedSec: clampedSec, coins, baits };
}
