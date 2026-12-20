import './styles/main.css';
import { BAITS } from './data/baits';
import { CONFIG } from './data/config';
import { POND_DECORS } from './data/decors';
import { SPECIES } from './data/species';
import { POND_THEMES } from './data/themes';
import { UPGRADES } from './data/upgrades';
import { ZenAudio } from './engine/audio';
import { CanvasEngine } from './engine/canvasEngine';
import { GyroController } from './engine/gyro';
import { setKeepAwake, triggerBiteHaptic, triggerHaptic } from './engine/native';
import {
  claimOfflineRewards,
  getPondCap,
  getSave,
  loadSave,
  persistSave,
  resetSave,
} from './store/save';
import type {
  AmbientType,
  Bait,
  CaughtResult,
  FishingPhase,
  PondDecorId,
  PondThemeId,
  Rarity,
  Species,
  TabId,
  UpgradeKey,
} from './types/game';
import { DomController } from './ui/domController';

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const audio = new ZenAudio();

let activeTab: TabId = 'fishing';
let phase: FishingPhase = 'IDLE';
let zenMode = false;
let lastTapTime = 0;
let waitTimer: number | null = null;
let currentFish: Species | null = null;
let caughtResult: CaughtResult | null = null;

function pickFish(bait: Bait): Species {
  const weights = bait.weights;
  const total = weights.common + weights.rare + weights.epic + weights.mythic;
  let roll = Math.random() * total;
  let rarity: Rarity = 'common';

  if (roll < weights.common) rarity = 'common';
  else if ((roll -= weights.common) < weights.rare) rarity = 'rare';
  else if ((roll -= weights.rare) < weights.epic) rarity = 'epic';
  else rarity = 'mythic';

  const pool = SPECIES.filter((s) => s.rarity === rarity);
  const chosenPool = pool.length > 0 ? pool : SPECIES;
  return chosenPool[Math.floor(Math.random() * chosenPool.length)];
}

const gyro = new GyroController((gyroActive) => {
  dom.setGyroMode(gyroActive);
});

const dom = new DomController({
  onTabSwitch(tab) {
    if (phase === 'WAITING' || phase === 'REELING') {
      cancelFishing();
    }
    activeTab = tab;
    engine.setActiveTab(tab);
    dom.setActiveTabUI(tab);
    if (tab !== 'pond' && zenMode) {
      zenMode = false;
      dom.setZenModeUI(false);
      void setKeepAwake(false);
    }
  },
  async onCast() {
    if (phase !== 'IDLE') return;
    audio.init();
    await gyro.requestPermission();

    const save = getSave();
    const bait = BAITS[dom.getBaitIndex()];
    if (bait.id !== 'rice') {
      const qty = save.baits[bait.id] ?? 0;
      if (qty <= 0) {
        dom.showToast('此魚餌數量不足');
        return;
      }
      save.baits[bait.id] = qty - 1;
      persistSave();
      dom.updateAllUI();
    }

    audio.playCast();
    triggerHaptic(save.settings.vibe, 'light', 20);
    engine.spawnRipple(engine.width / 2, engine.height / 2, 180, bait.color, 2.2);

    phase = 'WAITING';
    engine.setPhase('WAITING');
    dom.setFishingPhaseUI('WAITING');

    const waitMs =
      CONFIG.WAIT_MIN_MS + Math.random() * (CONFIG.WAIT_MAX_MS - CONFIG.WAIT_MIN_MS);
    waitTimer = window.setTimeout(triggerBite, waitMs);
  },
  onCancelCast() {
    cancelFishing();
  },
  onResetZero() {
    gyro.setDynamicZero();
    triggerHaptic(getSave().settings.vibe, 'light', 16);
    dom.showToast('已將當前握持角度設為零點');
  },
  onFeedPond() {
    audio.init();
    engine.spawnFeedPellets(4, false);
    triggerHaptic(getSave().settings.vibe, 'light', 18);
  },
  onSellPondFish(uid) {
    const save = getSave();
    const idx = save.pond.findIndex((f) => f.uid === uid);
    if (idx === -1) return;
    const [removed] = save.pond.splice(idx, 1);
    save.coins += removed.value;
    persistSave();
    engine.syncSwimFish();
    audio.playFeedSparkle();
    dom.updateAllUI();
    dom.showToast(`出售獲得 +${removed.value} 金幣`);
  },
  onKeepCatch() {
    const save = getSave();
    if (caughtResult && save.pond.length < getPondCap()) {
      save.pond.push({
        uid: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        speciesId: caughtResult.species.id,
        size: caughtResult.size,
        value: caughtResult.value,
        isShiny: caughtResult.isShiny,
      });
      persistSave();
      engine.syncSwimFish();
      dom.updateAllUI();
      dom.showToast(`已將「${caughtResult.species.name}」放入魚塘`);
    }
    dom.hideCatchModal();
    caughtResult = null;
    phase = 'IDLE';
    engine.setPhase('IDLE');
    dom.setFishingPhaseUI('IDLE');
  },
  onSellCatch() {
    const save = getSave();
    if (caughtResult) {
      save.coins += caughtResult.value;
      persistSave();
      audio.playFeedSparkle();
      dom.updateAllUI();
      dom.showToast(`出售獲得 +${caughtResult.value} 金幣`);
    }
    dom.hideCatchModal();
    caughtResult = null;
    phase = 'IDLE';
    engine.setPhase('IDLE');
    dom.setFishingPhaseUI('IDLE');
  },
  onBuyUpgrade(key: UpgradeKey) {
    const save = getSave();
    const def = UPGRADES.find((u) => u.key === key);
    if (!def) return;
    const lv = save.upgrades[key] ?? 0;
    if (lv >= def.maxLevel) return;
    const cost = def.costs[lv];
    if (save.coins < cost) {
      dom.showToast('金幣不足');
      return;
    }
    save.coins -= cost;
    save.upgrades[key] = lv + 1;
    persistSave();
    audio.playUpgrade();
    triggerHaptic(save.settings.vibe, 'medium', 28);
    dom.updateAllUI();
    dom.showToast(`${def.title} 升至 Lv ${lv + 1}`);
  },
  onSelectOrBuyTheme(themeId: PondThemeId) {
    const save = getSave();
    const theme = POND_THEMES.find((t) => t.id === themeId);
    if (!theme) return;
    if (save.unlockedThemes.includes(themeId)) {
      save.activeTheme = themeId;
      persistSave();
      audio.playRipple();
      dom.updateAllUI();
      dom.showToast(`已切換水景：${theme.name}`);
      return;
    }
    if (save.coins < theme.cost) {
      dom.showToast(`需要 ${theme.cost} 金幣才能解鎖`);
      return;
    }
    save.coins -= theme.cost;
    save.unlockedThemes.push(themeId);
    save.activeTheme = themeId;
    persistSave();
    audio.playUpgrade();
    triggerHaptic(save.settings.vibe, 'success', [30, 20, 45]);
    dom.updateAllUI();
    dom.showToast(`解鎖並套用：${theme.name}`);
  },
  onToggleOrBuyDecor(decorId: PondDecorId) {
    const save = getSave();
    const decor = POND_DECORS.find((d) => d.id === decorId);
    if (!decor) return;
    if (save.unlockedDecors.includes(decorId)) {
      const idx = save.activeDecors.indexOf(decorId);
      if (idx !== -1) {
        save.activeDecors.splice(idx, 1);
        dom.showToast(`已隱藏景物：${decor.name}`);
      } else {
        save.activeDecors.push(decorId);
        dom.showToast(`已顯示景物：${decor.name}`);
      }
      persistSave();
      audio.playRipple();
      dom.updateAllUI();
      return;
    }
    if (save.coins < decor.cost) {
      dom.showToast(`需要 ${decor.cost} 金幣才能解鎖`);
      return;
    }
    save.coins -= decor.cost;
    save.unlockedDecors.push(decorId);
    save.activeDecors.push(decorId);
    persistSave();
    audio.playUpgrade();
    triggerHaptic(save.settings.vibe, 'success', [30, 20, 45]);
    dom.updateAllUI();
    dom.showToast(`解鎖景物：${decor.name}`);
  },
  onResetSave() {
    resetSave();
    audio.enabled = true;
    audio.setSfxVolume(0.85);
    audio.setAmbient('off');
    audio.setBgm('off');
    engine.syncSwimFish();
    dom.updateAllUI();
    dom.showToast('已重置為初始存檔');
  },
  onToggleSfx() {
    const save = getSave();
    save.settings.sfx = !save.settings.sfx;
    audio.enabled = save.settings.sfx;
    if (!audio.enabled) audio.stopHold();
    persistSave();
    dom.updateAllUI();
    dom.showToast(audio.enabled ? '音效已開啟' : '音效已靜音');
  },
  onToggleVibe() {
    const save = getSave();
    save.settings.vibe = !save.settings.vibe;
    persistSave();
    dom.updateAllUI();
    if (save.settings.vibe) triggerBiteHaptic(true);
    dom.showToast(save.settings.vibe ? '震動回饋已開啟' : '震動回饋已關閉');
  },
  onSetSfxVolume(vol: number) {
    const save = getSave();
    save.settings.sfxVolume = vol;
    audio.setSfxVolume(vol);
    persistSave();
  },
  onSelectAmbient(type: AmbientType) {
    const save = getSave();
    save.settings.ambient = type;
    save.settings.noise = type !== 'off';
    audio.setAmbient(type);
    persistSave();
  },
  onSelectBgm(trackId: string) {
    const save = getSave();
    save.settings.bgm = trackId;
    audio.setBgm(trackId);
    persistSave();
  },
  onSetBgmVolume(vol: number) {
    const save = getSave();
    save.settings.bgmVolume = vol;
    audio.setBgmVolume(vol);
    persistSave();
  },
  onPickCustomBgmFile(file: File) {
    const save = getSave();
    save.settings.bgm = 'custom_local';
    audio.loadCustomBgmFile(file);
    persistSave();
    dom.showToast(`已載入 BGM：${file.name}`);
  },
  onTestBiteVibe() {
    audio.playBite();
    triggerBiteHaptic(true);
    dom.showToast('已觸發上鉤震動與提示音測試');
  },
  onSetZenMode(on) {
    zenMode = on;
    dom.setZenModeUI(on);
    void setKeepAwake(on);
    if (on) dom.showToast('純觀賞模式：輕觸水面互動，雙擊可退出');
  },
  onBaitIndexChange() {
    audio.playRipple();
  },
});

const engine = new CanvasEngine(canvas, audio, gyro, {
  onStageProgress(stage, total, holdPct, scalePct) {
    dom.updateTelemetry(stage, total, holdPct);
    if (currentFish && phase === 'REELING') {
      dom.setFishingPhaseUI(
        'REELING',
        currentFish.name,
        currentFish.driftLabel,
        `${currentFish.targetShapeLabel} ${scalePct}%`,
      );
    }
  },
  onCatchComplete() {
    finishCatch();
  },
  onTiltUpdate(degX, degY) {
    dom.updateTiltDisplay(degX, degY);
  },
  onBaitDropped() {
    dom.updateAllUI();
  },
});

function cancelFishing(): void {
  if (waitTimer) {
    window.clearTimeout(waitTimer);
    waitTimer = null;
  }
  audio.stopHold();
  gyro.resetTouch();
  currentFish = null;
  phase = 'IDLE';
  engine.setPhase('IDLE');
  dom.setFishingPhaseUI('IDLE');
}

function triggerBite(): void {
  if (phase !== 'WAITING') return;
  gyro.setDynamicZero();
  audio.playBite();
  triggerBiteHaptic(getSave().settings.vibe);

  const fish = pickFish(BAITS[dom.getBaitIndex()]);
  currentFish = fish;
  phase = 'REELING';
  engine.startReeling(fish);
  dom.setFishingPhaseUI('REELING', fish.name, fish.driftLabel, fish.targetShapeLabel);
}

function finishCatch(): void {
  if (!currentFish) return;
  audio.stopHold();
  audio.playCatch();
  triggerHaptic(getSave().settings.vibe, 'success', [45, 30, 90]);

  const sp = currentFish;
  const sizeNum = parseFloat(
    (sp.minSize + Math.random() * (sp.maxSize - sp.minSize)).toFixed(1),
  );
  const size = sizeNum.toFixed(1);
  const ratio = (sizeNum - sp.minSize) / (sp.maxSize - sp.minSize);
  const isShiny = Math.random() < CONFIG.SHINY_CHANCE;
  const baseVal = sp.baseValue + Math.round(ratio * sp.baseValue * 0.45);
  const value = isShiny ? baseVal * 2 : baseVal;

  const save = getSave();
  const prevRec = save.dex[sp.id];
  const isNew = !prevRec;
  const isRecord = !prevRec || sizeNum > prevRec.maxSize;

  save.dex[sp.id] = {
    count: (prevRec?.count ?? 0) + 1,
    maxSize: prevRec ? Math.max(prevRec.maxSize, sizeNum) : sizeNum,
    shiny: (prevRec?.shiny ?? false) || isShiny,
    nickname: prevRec?.nickname,
  };
  persistSave();

  caughtResult = { species: sp, size, value, isNew, isRecord, isShiny };
  phase = 'RESULT';
  engine.setPhase('RESULT');
  dom.setFishingPhaseUI('RESULT');
  dom.showCatchModal(caughtResult);
  dom.updateAllUI();
}

// 畫布互動事件
canvas.addEventListener('pointerdown', (e) => {
  audio.init();
  const now = performance.now();

  if (zenMode) {
    if (now - lastTapTime < 320) {
      zenMode = false;
      dom.setZenModeUI(false);
      void setKeepAwake(false);
      return;
    }
    lastTapTime = now;
  }

  if (activeTab === 'fishing' && phase === 'REELING') {
    gyro.touchActive = true;
    gyro.updateTouchFromPoint(
      e.clientX,
      e.clientY,
      engine.width / 2,
      engine.height / 2,
      engine.arenaRadius,
    );
  } else {
    const hue = Math.floor(Math.random() * 360);
    engine.spawnRipple(e.clientX, e.clientY, 120, `hsl(${hue}, 90%, 65%)`, 1.8);
    audio.playRipple();
    if (activeTab === 'pond') {
      engine.setAttractPoint(e.clientX, e.clientY, now);
    }
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (gyro.touchActive && activeTab === 'fishing' && phase === 'REELING') {
    gyro.updateTouchFromPoint(
      e.clientX,
      e.clientY,
      engine.width / 2,
      engine.height / 2,
      engine.arenaRadius,
    );
  }
});

window.addEventListener('pointerup', () => {
  if (gyro.touchActive) gyro.resetTouch();
});

window.addEventListener('pointercancel', () => {
  if (gyro.touchActive) gyro.resetTouch();
});

window.addEventListener('resize', () => {
  engine.resize();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    persistSave();
  }
});

// 初始化與主迴圈
const loaded = loadSave();
audio.enabled = loaded.settings.sfx;
audio.setSfxVolume(loaded.settings.sfxVolume);
audio.ambientType = loaded.settings.ambient;
audio.bgmTrackId = loaded.settings.bgm;
audio.setBgmVolume(loaded.settings.bgmVolume);
engine.syncSwimFish();
dom.updateAllUI();

const offlineReward = claimOfflineRewards();
if (offlineReward) {
  dom.updateAllUI();
  dom.showOfflineModal(offlineReward);
}

let lastTime = performance.now();
function loop(now: number): void {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  dom.updateFeedCooldownUI();
  engine.update(dt, now);
  engine.render(now);
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
