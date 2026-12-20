import { BAITS } from '../data/baits';
import { AMBIENT_OPTIONS, BGM_TRACKS } from '../data/bgm';
import { CONFIG } from '../data/config';
import { POND_DECORS } from '../data/decors';
import { SPECIES, getSpeciesById } from '../data/species';
import { POND_THEMES } from '../data/themes';
import { UPGRADES } from '../data/upgrades';
import { drawProceduralFish } from '../engine/fishRenderer';
import { supportsWebVibration } from '../engine/native';
import {
  getAutoFeedStat,
  getFeedStat,
  getPondCap,
  getSave,
  getSpeciesDisplayName,
  persistSave,
  setSpeciesNickname,
} from '../store/save';
import type {
  AmbientType,
  CaughtResult,
  FishingPhase,
  OfflineReward,
  PondDecorId,
  PondThemeId,
  TabId,
  UpgradeKey,
} from '../types/game';

export interface DomCallbacks {
  onTabSwitch: (tab: TabId) => void;
  onCast: () => void;
  onCancelCast: () => void;
  onResetZero: () => void;
  onFeedPond: () => void;
  onSellPondFish: (uid: string) => void;
  onKeepCatch: () => void;
  onSellCatch: () => void;
  onBuyUpgrade: (key: UpgradeKey) => void;
  onSelectOrBuyTheme: (themeId: PondThemeId) => void;
  onToggleOrBuyDecor: (decorId: PondDecorId) => void;
  onResetSave: () => void;
  onToggleSfx: () => void;
  onToggleVibe: () => void;
  onSetSfxVolume: (vol: number) => void;
  onSelectAmbient: (type: AmbientType) => void;
  onSelectBgm: (trackId: string) => void;
  onSetBgmVolume: (vol: number) => void;
  onPickCustomBgmFile: (file: File) => void;
  onTestBiteVibe: () => void;
  onSetZenMode: (on: boolean) => void;
  onBaitIndexChange: (nextIndex: number) => void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing DOM element: #${id}`);
  return el as T;
};

export class DomController {
  private readonly cb: DomCallbacks;
  private toastTimer: number | null = null;
  private resetConfirmPending = false;
  private resetConfirmTimer: number | null = null;
  private feedCooldownUntil = 0;
  private baitIndex = 0;

  // 圖鑑詳情動畫狀態
  private detailSpeciesId: string | null = null;
  private detailShowShiny = false;
  private detailRafId: number | null = null;

  // 元素參照
  public readonly mainOverlay = $('mainOverlay');
  public readonly btnExitZen = $<HTMLButtonElement>('btnExitZen');
  public readonly btnZenMode = $<HTMLButtonElement>('btnZenMode');
  public readonly hudCoins = $('hudCoins');
  public readonly hudPondCap = $('hudPondCap');
  public readonly gyroDot = $('gyroDot');
  public readonly gyroModeText = $('gyroModeText');
  public readonly gyroLiveVal = $('gyroLiveVal');
  public readonly btnAudioToggle = $<HTMLButtonElement>('btnAudioToggle');
  public readonly btnAudioSettings = $<HTMLButtonElement>('btnAudioSettings');
  public readonly btnVibeToggle = $<HTMLButtonElement>('btnVibeToggle');
  public readonly reelingBar = $('reelingBar');
  public readonly telStage = $('telStage');
  public readonly telHold = $('telHold');
  public readonly btnResetZero = $<HTMLButtonElement>('btnResetZero');

  public readonly tabFishing = $('tabFishing');
  public readonly tabPond = $('tabPond');
  public readonly tabDex = $('tabDex');
  public readonly tabUpgrades = $('tabUpgrades');

  public readonly fishingTitle = $('fishingTitle');
  public readonly fishingIdleUI = $('fishingIdleUI');
  public readonly fishingWaitUI = $('fishingWaitUI');
  public readonly fishingReelUI = $('fishingReelUI');
  public readonly reelHintMain = $('reelHintMain');
  public readonly btnBaitPrev = $<HTMLButtonElement>('btnBaitPrev');
  public readonly btnBaitNext = $<HTMLButtonElement>('btnBaitNext');
  public readonly baitDot = $('baitDot');
  public readonly baitName = $('baitName');
  public readonly baitQtyBadge = $('baitQtyBadge');
  public readonly baitDesc = $('baitDesc');
  public readonly btnCast = $<HTMLButtonElement>('btnCast');
  public readonly btnCancelCast = $<HTMLButtonElement>('btnCancelCast');

  public readonly autoFeedStatus = $('autoFeedStatus');
  public readonly btnFeedPond = $<HTMLButtonElement>('btnFeedPond');
  public readonly feedBtnText = $('feedBtnText');
  public readonly pondDropRateHint = $('pondDropRateHint');
  public readonly pondRoster = $('pondRoster');

  public readonly dexCountText = $('dexCountText');
  public readonly dexShinyCountText = $('dexShinyCountText');
  public readonly dexOpacitySlider = $<HTMLInputElement>('dexOpacitySlider');
  public readonly dexOpacityVal = $('dexOpacityVal');
  public readonly dexGrid = $('dexGrid');

  public readonly upgradeList = $('upgradeList');
  public readonly themeGrid = $('themeGrid');
  public readonly decorGrid = $('decorGrid');
  public readonly btnResetSave = $<HTMLButtonElement>('btnResetSave');

  public readonly catchModal = $('catchModal');
  public readonly modalRarity = $('modalRarity');
  public readonly modalNewTag = $('modalNewTag');
  public readonly modalRecordTag = $('modalRecordTag');
  public readonly modalShinyTag = $('modalShinyTag');
  public readonly modalFishName = $('modalFishName');
  public readonly modalFishSize = $('modalFishSize');
  public readonly modalFishValue = $('modalFishValue');
  public readonly btnKeepFish = $<HTMLButtonElement>('btnKeepFish');
  public readonly btnSellFish = $<HTMLButtonElement>('btnSellFish');
  public readonly fishPreviewCanvas = $<HTMLCanvasElement>('fishPreviewCanvas');

  // 圖鑑詳情彈窗
  public readonly dexDetailModal = $('dexDetailModal');
  public readonly dexDetailRarity = $('dexDetailRarity');
  public readonly dexDetailShape = $('dexDetailShape');
  public readonly btnCloseDexDetail = $<HTMLButtonElement>('btnCloseDexDetail');
  public readonly dexDetailCanvas = $<HTMLCanvasElement>('dexDetailCanvas');
  public readonly btnToggleDetailShiny = $<HTMLButtonElement>('btnToggleDetailShiny');
  public readonly dexDetailName = $('dexDetailName');
  public readonly dexDetailSubName = $('dexDetailSubName');
  public readonly dexDetailLore = $('dexDetailLore');
  public readonly dexDetailDrift = $('dexDetailDrift');
  public readonly dexDetailMaxSize = $('dexDetailMaxSize');
  public readonly dexDetailCount = $('dexDetailCount');
  public readonly dexNicknameInput = $<HTMLInputElement>('dexNicknameInput');
  public readonly btnSaveNickname = $<HTMLButtonElement>('btnSaveNickname');
  public readonly btnClearNickname = $<HTMLButtonElement>('btnClearNickname');

  // 音訊與震動設定彈窗
  public readonly audioModal = $('audioModal');
  public readonly btnCloseAudioModal = $<HTMLButtonElement>('btnCloseAudioModal');
  public readonly sfxVolSlider = $<HTMLInputElement>('sfxVolSlider');
  public readonly sfxVolVal = $('sfxVolVal');
  public readonly ambientChipGrid = $('ambientChipGrid');
  public readonly bgmChipGrid = $('bgmChipGrid');
  public readonly bgmVolSlider = $<HTMLInputElement>('bgmVolSlider');
  public readonly bgmVolVal = $('bgmVolVal');
  public readonly customBgmName = $('customBgmName');
  public readonly btnPickCustomBgm = $<HTMLButtonElement>('btnPickCustomBgm');
  public readonly customBgmInput = $<HTMLInputElement>('customBgmInput');
  public readonly btnTestBiteVibe = $<HTMLButtonElement>('btnTestBiteVibe');
  public readonly vibeSupportHint = $('vibeSupportHint');

  public readonly offlineModal = $('offlineModal');
  public readonly offlineDuration = $('offlineDuration');
  public readonly offlineCoins = $('offlineCoins');
  public readonly offlineBaitsText = $('offlineBaitsText');
  public readonly btnClaimOffline = $<HTMLButtonElement>('btnClaimOffline');

  public readonly toast = $('toast');

  constructor(callbacks: DomCallbacks) {
    this.cb = callbacks;
    this.bindEvents();
  }

  private bindEvents(): void {
    document.querySelectorAll<HTMLButtonElement>('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab as TabId | undefined;
        if (tab) this.cb.onTabSwitch(tab);
      });
    });

    this.btnBaitPrev.addEventListener('click', () => {
      this.baitIndex = (this.baitIndex - 1 + BAITS.length) % BAITS.length;
      this.cb.onBaitIndexChange(this.baitIndex);
      this.updateAllUI();
    });
    this.btnBaitNext.addEventListener('click', () => {
      this.baitIndex = (this.baitIndex + 1) % BAITS.length;
      this.cb.onBaitIndexChange(this.baitIndex);
      this.updateAllUI();
    });

    this.btnCast.addEventListener('click', () => this.cb.onCast());
    this.btnCancelCast.addEventListener('click', () => this.cb.onCancelCast());
    this.btnResetZero.addEventListener('click', () => this.cb.onResetZero());

    this.btnZenMode.addEventListener('click', () => this.cb.onSetZenMode(true));
    this.btnExitZen.addEventListener('click', () => this.cb.onSetZenMode(false));

    this.btnFeedPond.addEventListener('click', () => {
      const now = Date.now();
      if (now < this.feedCooldownUntil) return;
      this.feedCooldownUntil = now + CONFIG.FEED_COOLDOWN_MS;
      this.cb.onFeedPond();
      this.updateFeedCooldownUI();
    });

    this.pondRoster.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-sell-uid]');
      if (!target) return;
      const uid = target.dataset.sellUid;
      if (uid) this.cb.onSellPondFish(uid);
    });

    this.dexGrid.addEventListener('click', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('[data-dex-species-id]');
      if (!card) return;
      const speciesId = card.dataset.dexSpeciesId;
      if (speciesId) this.openDexDetail(speciesId);
    });

    this.dexOpacitySlider.addEventListener('input', () => {
      const pct = Number(this.dexOpacitySlider.value);
      const alpha = Math.max(0.4, Math.min(0.98, pct / 100));
      getSave().settings.dexOpacity = alpha;
      document.documentElement.style.setProperty('--dex-bg-alpha', alpha.toFixed(2));
      this.dexOpacityVal.textContent = `${pct}%`;
      persistSave();
    });

    this.btnCloseDexDetail.addEventListener('click', () => this.closeDexDetail());
    this.dexDetailModal.addEventListener('click', (e) => {
      if (e.target === this.dexDetailModal) this.closeDexDetail();
    });
    this.btnToggleDetailShiny.addEventListener('click', () => {
      this.detailShowShiny = !this.detailShowShiny;
      this.btnToggleDetailShiny.textContent = this.detailShowShiny ? '○ 檢視原色' : '✨ 檢視異色';
    });
    this.btnSaveNickname.addEventListener('click', () => {
      if (!this.detailSpeciesId) return;
      setSpeciesNickname(this.detailSpeciesId, this.dexNicknameInput.value);
      this.refreshDexDetailText();
      this.updateAllUI();
      this.showToast('已儲存靈魚暱稱');
    });
    this.btnClearNickname.addEventListener('click', () => {
      if (!this.detailSpeciesId) return;
      this.dexNicknameInput.value = '';
      setSpeciesNickname(this.detailSpeciesId, '');
      this.refreshDexDetailText();
      this.updateAllUI();
      this.showToast('已恢復靈魚原名');
    });

    this.upgradeList.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-upgrade-key]');
      if (!target) return;
      const key = target.dataset.upgradeKey as UpgradeKey | undefined;
      if (key) this.cb.onBuyUpgrade(key);
    });

    this.themeGrid.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-theme-id]');
      if (!target) return;
      const id = target.dataset.themeId as PondThemeId | undefined;
      if (id) this.cb.onSelectOrBuyTheme(id);
    });

    this.decorGrid.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-decor-id]');
      if (!target) return;
      const id = target.dataset.decorId as PondDecorId | undefined;
      if (id) this.cb.onToggleOrBuyDecor(id);
    });

    this.btnKeepFish.addEventListener('click', () => this.cb.onKeepCatch());
    this.btnSellFish.addEventListener('click', () => this.cb.onSellCatch());

    this.btnAudioToggle.addEventListener('click', () => this.cb.onToggleSfx());
    this.btnAudioSettings.addEventListener('click', () => this.openAudioModal());
    this.btnCloseAudioModal.addEventListener('click', () => this.closeAudioModal());
    this.audioModal.addEventListener('click', (e) => {
      if (e.target === this.audioModal) this.closeAudioModal();
    });
    this.btnVibeToggle.addEventListener('click', () => this.cb.onToggleVibe());

    this.sfxVolSlider.addEventListener('input', () => {
      const pct = Number(this.sfxVolSlider.value);
      this.sfxVolVal.textContent = `${pct}%`;
      this.cb.onSetSfxVolume(pct / 100);
    });
    this.bgmVolSlider.addEventListener('input', () => {
      const pct = Number(this.bgmVolSlider.value);
      this.bgmVolVal.textContent = `${pct}%`;
      this.cb.onSetBgmVolume(pct / 100);
    });
    this.ambientChipGrid.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-ambient-id]');
      if (!btn) return;
      const id = btn.dataset.ambientId as AmbientType | undefined;
      if (id) {
        this.cb.onSelectAmbient(id);
        this.renderAudioModalControls();
      }
    });
    this.bgmChipGrid.addEventListener('click', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-bgm-id]');
      if (!btn) return;
      const id = btn.dataset.bgmId;
      if (!id) return;
      if (id === 'custom_local') {
        this.customBgmInput.click();
        return;
      }
      this.cb.onSelectBgm(id);
      this.renderAudioModalControls();
    });
    this.btnPickCustomBgm.addEventListener('click', () => this.customBgmInput.click());
    this.customBgmInput.addEventListener('change', () => {
      const file = this.customBgmInput.files?.[0];
      if (!file) return;
      this.cb.onPickCustomBgmFile(file);
      this.customBgmName.textContent = `已載入：${file.name}`;
      this.renderAudioModalControls();
    });
    this.btnTestBiteVibe.addEventListener('click', () => this.cb.onTestBiteVibe());

    this.btnClaimOffline.addEventListener('click', () => {
      this.offlineModal.classList.add('hidden');
      this.offlineModal.classList.remove('flex');
    });

    this.btnResetSave.addEventListener('click', () => {
      if (!this.resetConfirmPending) {
        this.resetConfirmPending = true;
        this.btnResetSave.textContent = '再按一次確認重置';
        this.showToast('再按一次以確認清空所有存檔');
        if (this.resetConfirmTimer) window.clearTimeout(this.resetConfirmTimer);
        this.resetConfirmTimer = window.setTimeout(() => {
          this.resetConfirmPending = false;
          this.btnResetSave.textContent = '重置存檔';
        }, 3500);
        return;
      }
      this.resetConfirmPending = false;
      this.btnResetSave.textContent = '重置存檔';
      if (this.resetConfirmTimer) window.clearTimeout(this.resetConfirmTimer);
      this.cb.onResetSave();
    });
  }

  getBaitIndex(): number {
    return this.baitIndex;
  }

  setActiveTabUI(tab: TabId): void {
    this.tabFishing.classList.toggle('hidden', tab !== 'fishing');
    this.tabPond.classList.toggle('hidden', tab !== 'pond');
    this.tabDex.classList.toggle('hidden', tab !== 'dex');
    this.tabUpgrades.classList.toggle('hidden', tab !== 'upgrades');

    document.querySelectorAll<HTMLButtonElement>('.nav-tab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    this.updateAllUI();
  }

  setFishingPhaseUI(
    phase: FishingPhase,
    fishName?: string,
    driftLabel?: string,
    targetShapeLabel?: string,
  ): void {
    this.fishingTitle.classList.toggle('opacity-20', phase === 'REELING');
    this.fishingIdleUI.classList.toggle('hidden', phase !== 'IDLE');
    this.fishingWaitUI.classList.toggle('hidden', phase !== 'WAITING');
    this.fishingReelUI.classList.toggle('hidden', phase !== 'REELING');
    this.reelingBar.classList.toggle('hidden', phase !== 'REELING');

    if (phase === 'REELING' && fishName) {
      const shapePart = targetShapeLabel ? ` ・ ${targetShapeLabel}` : '';
      this.reelHintMain.textContent = `${fishName} ・ ${driftLabel ?? '動態平衡'}${shapePart}`;
    }
  }

  setGyroMode(active: boolean): void {
    if (active) {
      this.gyroDot.className =
        'w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]';
      this.gyroModeText.textContent = '陀螺儀';
    } else {
      this.gyroDot.className =
        'w-1.5 h-1.5 rounded-full bg-fuchsia-400 shadow-[0_0_6px_#e879f9]';
      this.gyroModeText.textContent = '觸控';
    }
  }

  updateTiltDisplay(degX: number, degY: number): void {
    this.gyroLiveVal.textContent = `${degX}°/${degY}°`;
  }

  updateTelemetry(stage: number, total: number, holdPct: number): void {
    this.telStage.textContent = `${stage}/${total}`;
    this.telHold.textContent = `${holdPct}%`;
  }

  setZenModeUI(on: boolean): void {
    this.mainOverlay.classList.toggle('hidden', on);
    this.btnExitZen.classList.toggle('hidden', !on);
  }

  updateFeedCooldownUI(): void {
    const remaining = this.feedCooldownUntil - Date.now();
    if (remaining > 0) {
      this.btnFeedPond.disabled = true;
      this.feedBtnText.textContent = `飼料冷卻中 ${(remaining / 1000).toFixed(1)}s`;
    } else {
      this.btnFeedPond.disabled = false;
      this.feedBtnText.textContent = '撒下基礎飼料 (餵魚)';
    }
  }

  private openAudioModal(): void {
    this.renderAudioModalControls();
    this.audioModal.classList.remove('hidden');
    this.audioModal.classList.add('flex');
  }

  private closeAudioModal(): void {
    this.audioModal.classList.add('hidden');
    this.audioModal.classList.remove('flex');
  }

  private renderAudioModalControls(): void {
    const save = getSave();
    const sfxPct = Math.round((save.settings.sfxVolume ?? 0.85) * 100);
    const bgmPct = Math.round((save.settings.bgmVolume ?? 0.45) * 100);
    this.sfxVolSlider.value = String(sfxPct);
    this.sfxVolVal.textContent = `${sfxPct}%`;
    this.bgmVolSlider.value = String(bgmPct);
    this.bgmVolVal.textContent = `${bgmPct}%`;

    this.ambientChipGrid.innerHTML = AMBIENT_OPTIONS.map(
      (opt) => `
        <button data-ambient-id="${opt.id}" class="chip-btn py-1.5 rounded-xl text-[11px] flex flex-col items-center gap-0.5 ${
          save.settings.ambient === opt.id ? 'active' : ''
        }">
          <span>${opt.icon}</span>
          <span>${opt.name}</span>
        </button>
      `,
    ).join('');

    this.bgmChipGrid.innerHTML = BGM_TRACKS.map(
      (tr) => `
        <button data-bgm-id="${tr.id}" class="chip-btn py-2 px-2.5 rounded-xl text-left flex flex-col gap-0.5 ${
          save.settings.bgm === tr.id ? 'active' : ''
        }">
          <span class="text-[11px] font-medium">${tr.name}</span>
          <span class="text-[9px] text-slate-400 truncate">${tr.desc}</span>
        </button>
      `,
    ).join('');

    this.vibeSupportHint.textContent = supportsWebVibration()
      ? '此裝置支援網頁震動回饋，上鉤時將觸發強烈三段震動＋邊緣閃光。'
      : '偵測到目前瀏覽器不支援網頁震動（例如 iOS Safari），已啟用上鉤雙響鐘鳴＋邊緣閃光提示；未來打包為 Capacitor App 後將自動啟用 iPhone Taptic Engine。';
  }

  private openDexDetail(speciesId: string): void {
    const save = getSave();
    const rec = save.dex[speciesId];
    if (!rec) return;
    const sp = getSpeciesById(speciesId);
    this.detailSpeciesId = speciesId;
    this.detailShowShiny = !!rec.shiny;

    this.dexDetailRarity.textContent = sp.rarityLabel;
    this.dexDetailShape.textContent = sp.targetShapeLabel;
    this.dexDetailLore.textContent = sp.lore;
    this.dexDetailDrift.textContent = sp.driftLabel;
    this.dexDetailMaxSize.textContent = `${Number(rec.maxSize).toFixed(1)}cm`;
    this.dexDetailCount.textContent = `${rec.count} 次`;
    this.dexNicknameInput.value = rec.nickname ?? '';

    this.btnToggleDetailShiny.classList.toggle('hidden', !rec.shiny);
    if (rec.shiny) {
      this.btnToggleDetailShiny.textContent = this.detailShowShiny ? '○ 檢視原色' : '✨ 檢視異色';
    }

    this.refreshDexDetailText();
    this.dexDetailModal.classList.remove('hidden');
    this.dexDetailModal.classList.add('flex');
    this.startDexDetailAnimation();
  }

  private refreshDexDetailText(): void {
    if (!this.detailSpeciesId) return;
    const sp = getSpeciesById(this.detailSpeciesId);
    const rec = getSave().dex[this.detailSpeciesId];
    const nick = rec?.nickname?.trim();
    if (nick) {
      this.dexDetailName.textContent = nick;
      this.dexDetailSubName.textContent = sp.name;
      this.dexDetailSubName.classList.remove('hidden');
    } else {
      this.dexDetailName.textContent = sp.name;
      this.dexDetailSubName.classList.add('hidden');
    }
  }

  private startDexDetailAnimation(): void {
    if (this.detailRafId !== null) cancelAnimationFrame(this.detailRafId);
    const ctx = this.dexDetailCanvas.getContext('2d');
    if (!ctx) return;

    const animate = (now: number) => {
      if (!this.detailSpeciesId) return;
      const sp = getSpeciesById(this.detailSpeciesId);
      const w = this.dexDetailCanvas.width;
      const h = this.dexDetailCanvas.height;
      ctx.clearRect(0, 0, w, h);

      // 背景微光水波
      const grad = ctx.createRadialGradient(w / 2, h / 2, 12, w / 2, h / 2, 130);
      grad.addColorStop(0, 'rgba(34, 211, 238, 0.14)');
      grad.addColorStop(1, 'rgba(2, 6, 23, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const swimY = h / 2 + Math.sin(now * 0.0022) * 8;
      const tilt = Math.cos(now * 0.0022) * 0.08;
      drawProceduralFish(
        ctx,
        w / 2 + 8,
        swimY,
        tilt,
        52,
        sp.colors,
        now * 0.0055,
        1,
        this.detailShowShiny,
        sp.bodyType,
        now,
      );

      this.detailRafId = requestAnimationFrame(animate);
    };
    this.detailRafId = requestAnimationFrame(animate);
  }

  private closeDexDetail(): void {
    this.detailSpeciesId = null;
    if (this.detailRafId !== null) {
      cancelAnimationFrame(this.detailRafId);
      this.detailRafId = null;
    }
    this.dexDetailModal.classList.add('hidden');
    this.dexDetailModal.classList.remove('flex');
  }

  showCatchModal(result: CaughtResult): void {
    this.modalRarity.textContent = result.species.rarityLabel;
    this.modalNewTag.textContent = result.isNew ? '新魚種' : '重複魚種';
    this.modalNewTag.className = result.isNew
      ? 'text-[11px] tracking-wider px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 font-medium'
      : 'text-[11px] tracking-wider px-2.5 py-0.5 rounded-full bg-white/10 text-slate-300 border border-white/15';

    this.modalRecordTag.classList.toggle('hidden', !result.isRecord || result.isNew);
    this.modalShinyTag.classList.toggle('hidden', !result.isShiny);

    this.modalFishName.textContent = (result.isShiny ? '✨ ' : '') + result.species.name;
    this.modalFishSize.textContent = `${result.size} cm`;
    this.modalFishValue.textContent = `${result.value} 金幣`;
    this.btnSellFish.textContent = `出售 (+${result.value} 金幣)`;

    const pondFull = getSave().pond.length >= getPondCap();
    this.btnKeepFish.disabled = pondFull;
    this.btnKeepFish.textContent = pondFull ? '魚塘已滿' : '放入魚塘';

    const pCtx = this.fishPreviewCanvas.getContext('2d');
    if (pCtx) {
      pCtx.clearRect(0, 0, 224, 128);
      drawProceduralFish(
        pCtx,
        118,
        64,
        0,
        46,
        result.species.colors,
        0.4,
        1,
        result.isShiny,
        result.species.bodyType,
      );
    }

    this.catchModal.classList.remove('hidden');
    this.catchModal.classList.add('flex');
  }

  hideCatchModal(): void {
    this.catchModal.classList.add('hidden');
    this.catchModal.classList.remove('flex');
  }

  showOfflineModal(reward: OfflineReward): void {
    const mins = Math.floor(reward.elapsedSec / 60);
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    this.offlineDuration.textContent =
      hrs > 0 ? `離線 ${hrs} 小時 ${remMins} 分` : `離線 ${remMins} 分鐘`;
    this.offlineCoins.textContent = `+${reward.coins} 金幣`;

    const baitParts: string[] = [];
    if (reward.baits.algae) baitParts.push(`螢光藻餌 +${reward.baits.algae}`);
    if (reward.baits.stardust) baitParts.push(`星塵光餌 +${reward.baits.stardust}`);
    if (reward.baits.void) baitParts.push(`虛空虹餌 +${reward.baits.void}`);
    this.offlineBaitsText.textContent =
      baitParts.length > 0 ? `萃取掉落：${baitParts.join('・')}` : '自動餵食持續守護魚塘中';

    this.offlineModal.classList.remove('hidden');
    this.offlineModal.classList.add('flex');
  }

  showToast(msg: string): void {
    this.toast.textContent = msg;
    this.toast.classList.remove('opacity-0');
    this.toast.classList.add('opacity-100');
    if (this.toastTimer) window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      this.toast.classList.remove('opacity-100');
      this.toast.classList.add('opacity-0');
    }, 2200);
  }

  updateAllUI(): void {
    const save = getSave();
    this.hudCoins.textContent = String(save.coins);
    this.hudPondCap.textContent = `${save.pond.length}/${getPondCap()}`;
    this.btnAudioToggle.classList.toggle('off', !save.settings.sfx);
    this.btnVibeToggle.classList.toggle('off', !save.settings.vibe);

    // 同步圖鑑底色透明度
    const opacityPct = Math.round((save.settings.dexOpacity ?? 0.86) * 100);
    document.documentElement.style.setProperty(
      '--dex-bg-alpha',
      (save.settings.dexOpacity ?? 0.86).toFixed(2),
    );
    this.dexOpacitySlider.value = String(opacityPct);
    this.dexOpacityVal.textContent = `${opacityPct}%`;

    // 魚餌
    const bait = BAITS[this.baitIndex];
    this.baitName.textContent = bait.name;
    this.baitDesc.textContent = bait.desc;
    this.baitDot.style.backgroundColor = bait.color;
    this.baitDot.style.boxShadow = `0 0 10px ${bait.color}`;
    if (bait.id === 'rice') {
      this.baitQtyBadge.textContent = '∞';
      this.btnCast.disabled = false;
    } else {
      const qty = save.baits[bait.id] ?? 0;
      this.baitQtyBadge.textContent = `剩餘 ${qty}`;
      this.btnCast.disabled = qty <= 0;
    }

    // 魚塘提示
    const feedStat = getFeedStat();
    const autoStat = getAutoFeedStat();
    this.pondDropRateHint.textContent = `特殊餌產出率 ${Math.round(feedStat.dropRate * 100)}%`;
    this.autoFeedStatus.textContent =
      autoStat.intervalSec > 0
        ? `∞ 自動靈餵中 (${autoStat.intervalSec}s)`
        : '輕觸水面吸引魚群';

    this.renderPondRoster();
    this.renderDex();
    this.renderUpgrades();
    this.renderThemes();
    this.renderDecors();
    persistSave();
  }

  private renderPondRoster(): void {
    const save = getSave();
    if (save.pond.length === 0) {
      this.pondRoster.innerHTML = `<div class="w-full py-3 text-center text-xs text-slate-500">魚塘目前空無一魚，快去垂釣吧！</div>`;
      return;
    }
    this.pondRoster.innerHTML = save.pond
      .map((item) => {
        const sp = getSpeciesById(item.speciesId);
        const displayName = getSpeciesDisplayName(item.speciesId);
        const dotColor = item.isShiny ? '#e879f9' : sp.colors[0];
        return `
          <div class="shrink-0 w-36 rounded-xl bg-slate-900/75 border ${item.isShiny ? 'border-fuchsia-400/50' : 'border-white/10'} p-2 flex flex-col justify-between gap-1.5">
            <div class="flex items-center gap-1.5">
              <span class="w-2 h-2 rounded-full shrink-0" style="background:${dotColor};box-shadow:0 0 8px ${dotColor}"></span>
              <span class="text-xs font-medium text-slate-100 truncate">${item.isShiny ? '✨' : ''}${displayName}</span>
            </div>
            <div class="flex items-center justify-between text-[10px] text-slate-400">
              <span>${item.size} cm</span>
              <button data-sell-uid="${item.uid}" class="px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 active:scale-95">
                出售 +${item.value}
              </button>
            </div>
          </div>
        `;
      })
      .join('');
  }

  private renderDex(): void {
    const save = getSave();
    const unlockedCount = SPECIES.filter((s) => save.dex[s.id]).length;
    const shinyCount = SPECIES.filter((s) => save.dex[s.id]?.shiny).length;
    this.dexCountText.textContent = `${unlockedCount} / ${SPECIES.length}`;
    this.dexShinyCountText.textContent = `${shinyCount} / ${SPECIES.length}`;

    this.dexGrid.innerHTML = SPECIES.map((sp) => {
      const rec = save.dex[sp.id];
      if (!rec) {
        return `
          <div class="rounded-2xl p-3 bg-slate-900/70 border border-white/10 flex flex-col justify-between gap-2 opacity-75">
            <div class="flex items-center justify-between">
              <span class="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-slate-400">${sp.rarityLabel}</span>
              <span class="text-xs text-slate-500">???</span>
            </div>
            <div class="py-3 text-center">
              <div class="text-lg tracking-widest text-slate-500 font-light">? ? ?</div>
              <div class="text-[10px] text-slate-400 mt-1">推薦：${sp.baitHint}</div>
            </div>
          </div>
        `;
      }
      const displayName = rec.nickname?.trim() ? rec.nickname.trim() : sp.name;
      return `
        <button
          data-dex-species-id="${sp.id}"
          class="text-left rounded-2xl p-2.5 bg-slate-900/80 flex flex-col justify-between gap-1 border active:scale-[0.98] transition ${
            rec.shiny ? 'border-fuchsia-400/55' : 'border-white/12'
          }"
        >
          <div class="flex items-center justify-between gap-1 w-full">
            <span class="text-[10px] px-2 py-0.5 rounded-full bg-white/5 text-cyan-300 border border-cyan-400/25">${sp.rarityLabel}</span>
            ${rec.shiny ? `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-fuchsia-500/20 text-fuchsia-200 border border-fuchsia-400/40">✨異色</span>` : `<span class="text-[10px] text-slate-300">${sp.targetShapeLabel}</span>`}
          </div>
          <div class="flex items-center justify-center h-12 my-0.5 w-full">
            <canvas class="dex-mini-canvas" data-species-id="${sp.id}" data-shiny="${rec.shiny ? '1' : '0'}" width="110" height="48"></canvas>
          </div>
          <div class="text-xs font-medium text-white truncate text-center w-full">${displayName}</div>
          <div class="pt-1 border-t border-white/10 flex items-center justify-between text-[10px] text-slate-300 tabular-nums w-full">
            <span>最大 <strong class="text-slate-100">${Number(rec.maxSize).toFixed(1)}cm</strong></span>
            <span>捕獲 <strong class="text-cyan-300">${rec.count}</strong></span>
          </div>
        </button>
      `;
    }).join('');

    this.dexGrid.querySelectorAll<HTMLCanvasElement>('.dex-mini-canvas').forEach((cv) => {
      const sp = getSpeciesById(cv.dataset.speciesId ?? '');
      const shiny = cv.dataset.shiny === '1';
      const c = cv.getContext('2d');
      if (!c) return;
      c.clearRect(0, 0, cv.width, cv.height);
      drawProceduralFish(c, 58, 24, 0, 18, sp.colors, 0.35, 0.96, shiny, sp.bodyType);
    });
  }

  private renderUpgrades(): void {
    const save = getSave();
    this.upgradeList.innerHTML = UPGRADES.map((up) => {
      const lv = save.upgrades[up.key] ?? 0;
      const isMax = lv >= up.maxLevel;
      const cost = isMax ? 0 : up.costs[lv];
      const canAfford = save.coins >= cost;

      return `
        <div class="glass-panel rounded-2xl p-3 flex flex-col gap-2">
          <div class="flex items-start justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              <div class="w-8 h-8 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-base shrink-0" style="color:${up.accent}">
                ${up.icon}
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-medium text-white">${up.title}</span>
                  <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-white/10 text-cyan-200 tabular-nums">Lv ${lv}/${up.maxLevel}</span>
                </div>
                <p class="text-[10px] text-slate-400 mt-0.5 leading-snug">${up.desc}</p>
              </div>
            </div>
            <button
              data-upgrade-key="${up.key}"
              ${isMax || !canAfford ? 'disabled' : ''}
              class="shrink-0 px-3 py-1.5 rounded-xl text-[11px] font-medium tabular-nums transition active:scale-95 ${
                isMax
                  ? 'bg-white/5 border border-white/10 text-slate-500'
                  : canAfford
                    ? 'bg-amber-500/20 border border-amber-400/45 text-amber-200'
                    : 'bg-white/5 border border-white/10 text-slate-500 opacity-60'
              }"
            >
              ${isMax ? '已滿級' : `${cost} 金幣`}
            </button>
          </div>
          <div class="text-[10px] text-cyan-300/90 px-1">${up.statLabel(lv)}</div>
        </div>
      `;
    }).join('');
  }

  private renderDecors(): void {
    const save = getSave();
    this.decorGrid.innerHTML = POND_DECORS.map((decor) => {
      const unlocked = save.unlockedDecors.includes(decor.id);
      const active = save.activeDecors.includes(decor.id);
      const canAfford = save.coins >= decor.cost;

      return `
        <button
          data-decor-id="${decor.id}"
          class="glass-panel rounded-2xl p-2 text-center flex flex-col items-center gap-1 border transition active:scale-[0.97] ${
            active ? 'border-emerald-400/60 shadow-[0_0_12px_rgba(52,211,153,0.18)]' : 'border-white/10'
          }"
        >
          <span class="w-2.5 h-2.5 rounded-full" style="background:${decor.accent};box-shadow:0 0 8px ${decor.accent}"></span>
          <span class="text-[11px] font-medium text-white truncate w-full">${decor.name}</span>
          <span class="text-[10px] ${
            active
              ? 'text-emerald-300'
              : unlocked
                ? 'text-slate-400'
                : canAfford
                  ? 'text-amber-300'
                  : 'text-slate-500'
          }">
            ${active ? '顯示中' : unlocked ? '已隱藏' : `${decor.cost}幣`}
          </span>
        </button>
      `;
    }).join('');
  }

  private renderThemes(): void {
    const save = getSave();
    this.themeGrid.innerHTML = POND_THEMES.map((theme) => {
      const unlocked = save.unlockedThemes.includes(theme.id);
      const active = save.activeTheme === theme.id;
      const canAfford = save.coins >= theme.cost;

      return `
        <button
          data-theme-id="${theme.id}"
          class="glass-panel rounded-2xl p-2.5 text-left flex flex-col gap-1.5 border transition active:scale-[0.98] ${
            active ? 'border-cyan-400/65 shadow-[0_0_16px_rgba(34,211,238,0.2)]' : 'border-white/10'
          }"
        >
          <div class="w-full h-11 rounded-xl border border-white/10" style="background:${theme.previewGradient}"></div>
          <div class="flex items-center justify-between gap-1">
            <span class="text-xs font-medium text-white truncate">${theme.name}</span>
            <span class="text-[10px] shrink-0 ${
              active
                ? 'text-cyan-300'
                : unlocked
                  ? 'text-emerald-300'
                  : canAfford
                    ? 'text-amber-300'
                    : 'text-slate-500'
            }">
              ${active ? '使用中' : unlocked ? '切換' : `${theme.cost}幣`}
            </span>
          </div>
          <div class="text-[10px] text-slate-400 leading-tight truncate">${theme.desc}</div>
        </button>
      `;
    }).join('');
  }
}
