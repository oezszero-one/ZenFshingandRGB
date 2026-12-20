import { CONFIG } from '../data/config';
import { getSpeciesById } from '../data/species';
import {
  getActiveTheme,
  getAutoFeedStat,
  getFeedStat,
  getSave,
  getSensorStat,
  persistSave,
} from '../store/save';
import type {
  BaitOrb,
  FishingPhase,
  FloatText,
  Pellet,
  Ripple,
  Species,
  SwimFish,
  TabId,
  TargetShape,
} from '../types/game';
import type { ZenAudio } from './audio';
import { drawProceduralFish } from './fishRenderer';
import type { GyroController } from './gyro';
import { triggerHaptic } from './native';

interface AmbientParticle {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  phase: number;
  hue: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
}

interface LotusPad {
  homeX: number;
  homeY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  angle: number;
  hasFlower: boolean;
  notchAngle: number;
}

interface WaterLantern {
  x: number;
  y: number;
  vx: number;
  vy: number;
  phase: number;
  size: number;
}

interface CatchSpectacle {
  fish: Species;
  elapsed: number;
  duration: number;
  firedCallback: boolean;
}

interface Point2D {
  x: number;
  y: number;
}

export interface CanvasCallbacks {
  onStageProgress: (stage: number, total: number, holdPct: number, scalePct: number) => void;
  onCatchComplete: () => void;
  onTiltUpdate: (degX: number, degY: number) => void;
  onBaitDropped: () => void;
}

function getPolygonPoints(shape: TargetShape, radius: number, rotation: number): Point2D[] {
  const pts: Point2D[] = [];
  if (shape === 'diamond') {
    const raw: Point2D[] = [
      { x: 0, y: -radius * 1.15 },
      { x: radius * 0.88, y: 0 },
      { x: 0, y: radius * 1.15 },
      { x: -radius * 0.88, y: 0 },
    ];
    const cos = Math.cos(rotation);
    const sin = Math.sin(rotation);
    for (const p of raw) {
      pts.push({ x: p.x * cos - p.y * sin, y: p.x * sin + p.y * cos });
    }
  } else if (shape === 'hexagon') {
    for (let i = 0; i < 6; i++) {
      const a = rotation + (i * Math.PI) / 3;
      pts.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
    }
  } else if (shape === 'star') {
    const spikes = 5;
    const outerR = radius * 1.18;
    const innerR = radius * 0.58;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = rotation - Math.PI / 2 + (i * Math.PI) / spikes;
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
  }
  return pts;
}

function pointInPolygon(px: number, py: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function tracePolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  poly: Point2D[],
): void {
  if (poly.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(cx + poly[0].x, cy + poly[0].y);
  for (let i = 1; i < poly.length; i++) {
    ctx.lineTo(cx + poly[i].x, cy + poly[i].y);
  }
  ctx.closePath();
}

export class CanvasEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly audio: ZenAudio;
  private readonly gyro: GyroController;
  private readonly callbacks: CanvasCallbacks;

  public width = 390;
  public height = 844;
  public arenaRadius = 128;

  private activeTab: TabId = 'fishing';
  private phase: FishingPhase = 'IDLE';

  private swimFish: SwimFish[] = [];
  private ripples: Ripple[] = [];
  private pellets: Pellet[] = [];
  private baitOrbs: BaitOrb[] = [];
  private floatTexts: FloatText[] = [];
  private ambients: AmbientParticle[] = [];
  private sparks: SparkParticle[] = [];
  private lotusPads: LotusPad[] = [];
  private lanterns: WaterLantern[] = [];
  private attractPoint: { x: number; y: number; until: number } | null = null;

  private currentFish: Species | null = null;
  private stageCurrent = 0;
  private stageTotal = 1;
  private targetX = 0;
  private targetY = 0;
  private dotX = 0;
  private dotY = 0;
  private dotTrail: Array<{ x: number; y: number }> = [];
  private holdProgress = 0;
  private reelElapsed = 0;
  private lastVibeMs = 0;
  private waitRippleTimer = 0;
  private autoFeedAccum = 0;
  private biteFlashAlpha = 0;
  private catchSpectacle: CatchSpectacle | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    audio: ZenAudio,
    gyro: GyroController,
    callbacks: CanvasCallbacks,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.audio = audio;
    this.gyro = gyro;
    this.callbacks = callbacks;

    this.resize();
    this.initAmbients();
    this.initDecors();
  }

  private initAmbients(): void {
    this.ambients = Array.from({ length: 28 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      r: 1.2 + Math.random() * 2.6,
      vx: -10 + Math.random() * 20,
      vy: 6 + Math.random() * 14,
      phase: Math.random() * Math.PI * 2,
      hue: Math.random() * 360,
    }));
  }

  private initDecors(): void {
    const anchors = [
      { fx: 0.16, fy: 0.24, r: 22, flower: true },
      { fx: 0.84, fy: 0.28, r: 19, flower: false },
      { fx: 0.14, fy: 0.62, r: 18, flower: false },
      { fx: 0.82, fy: 0.6, r: 24, flower: true },
      { fx: 0.28, fy: 0.44, r: 16, flower: false },
    ];
    this.lotusPads = anchors.map((a) => ({
      homeX: this.width * a.fx,
      homeY: this.height * a.fy,
      x: this.width * a.fx,
      y: this.height * a.fy,
      vx: 0,
      vy: 0,
      r: a.r,
      angle: Math.random() * Math.PI * 2,
      hasFlower: a.flower,
      notchAngle: Math.random() * Math.PI * 2,
    }));

    this.lanterns = Array.from({ length: 3 }, (_, i) => ({
      x: this.width * (0.25 + i * 0.25),
      y: this.height * (0.3 + Math.random() * 0.32),
      vx: (Math.random() > 0.5 ? 1 : -1) * (5 + Math.random() * 5),
      vy: (Math.random() > 0.5 ? 1 : -1) * (3 + Math.random() * 4),
      phase: Math.random() * Math.PI * 2,
      size: 9 + Math.random() * 3,
    }));
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.arenaRadius = Math.max(96, Math.min(this.width * 0.37, 148));
    if (this.lotusPads.length > 0) this.initDecors();
  }

  setActiveTab(tab: TabId): void {
    this.activeTab = tab;
  }

  setPhase(phase: FishingPhase): void {
    this.phase = phase;
    if (phase === 'WAITING') {
      this.waitRippleTimer = 0.2;
    }
    if (phase !== 'REELING') {
      this.dotTrail = [];
      this.holdProgress = 0;
    }
    if (phase === 'IDLE') {
      this.catchSpectacle = null;
    }
  }

  startReeling(fish: Species): void {
    this.currentFish = fish;
    this.stageCurrent = 0;
    this.stageTotal = fish.stages;
    this.dotX = 0;
    this.dotY = 0;
    this.dotTrail = [];
    this.holdProgress = 0;
    this.reelElapsed = 0;
    this.biteFlashAlpha = 0.9;
    this.catchSpectacle = null;
    this.phase = 'REELING';

    this.spawnRipple(this.width / 2, this.height / 2, 240, fish.colors[0], 3.4);
    this.spawnRipple(this.width / 2, this.height / 2, 170, fish.colors[1] ?? fish.colors[0], 2.2);
    this.spawnSparks(this.width / 2, this.height / 2, 14, fish.colors[0]);
    this.spawnTargetRing();
    this.callbacks.onStageProgress(1, this.stageTotal, 0, Math.round(fish.targetScale * 100));
  }

  private getStageShrink(): number {
    return Math.max(0.72, 1 - this.stageCurrent * 0.12);
  }

  private spawnTargetRing(): void {
    const maxOffset = this.arenaRadius * 0.56;
    const minOffset = this.arenaRadius * 0.2;
    const dist = minOffset + Math.random() * (maxOffset - minOffset);
    const angle = Math.random() * Math.PI * 2;
    this.targetX = Math.cos(angle) * dist;
    this.targetY = Math.sin(angle) * dist;
  }

  syncSwimFish(): void {
    const save = getSave();
    const existingMap = new Map(this.swimFish.map((f) => [f.uid, f]));
    this.swimFish = save.pond.map((item) => {
      const existing = existingMap.get(item.uid);
      if (existing) return existing;
      const sp = getSpeciesById(item.speciesId);
      return {
        uid: item.uid,
        species: sp,
        isShiny: !!item.isShiny,
        x: this.width * (0.2 + Math.random() * 0.6),
        y: this.height * (0.24 + Math.random() * 0.44),
        angle: Math.random() * Math.PI * 2,
        speed: 0.5 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        size: 16 + Math.min(13, parseFloat(item.size) * 0.12),
        trail: [],
      };
    });
  }

  spawnRipple(
    x: number,
    y: number,
    maxR = 120,
    color = '#22d3ee',
    lineWidth = 2,
  ): void {
    this.ripples.push({ x, y, r: 6, maxR, color, lineWidth, alpha: 0.85 });
  }

  spawnSparks(x: number, y: number, count: number, color: string): void {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const spd = 65 + Math.random() * 140;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: 1.8 + Math.random() * 2.8,
        color,
        life: 0.8 + Math.random() * 0.4,
      });
    }
  }

  setAttractPoint(x: number, y: number, nowMs: number): void {
    this.attractPoint = { x, y, until: nowMs + 3800 };
    // 點擊水面也會輕推鄰近蓮葉
    for (const pad of this.lotusPads) {
      const dx = pad.x - x;
      const dy = pad.y - y;
      const d = Math.hypot(dx, dy);
      if (d > 1 && d < 95) {
        const push = (1 - d / 95) * 90;
        pad.vx += (dx / d) * push;
        pad.vy += (dy / d) * push;
      }
    }
  }

  spawnFeedPellets(count = 4, auto = false): void {
    const cx = this.width / 2;
    const cy = this.height * 0.46;
    const spread = Math.min(this.width * 0.34, 150);
    for (let i = 0; i < count; i++) {
      const px = cx + (Math.random() * 2 - 1) * spread;
      const py = cy + (Math.random() * 2 - 1) * (spread * 0.72);
      this.pellets.push({
        x: px,
        y: py,
        r: auto ? 3.2 : 4,
        phase: Math.random() * Math.PI * 2,
      });
      this.spawnRipple(px, py, auto ? 44 : 62, auto ? '#fbbf24' : '#34d399', 1.4);
    }
    if (auto) {
      this.spawnFloatText(cx, cy - 88, '自動靈餵 +飼料', '#fbbf24');
    }
  }

  spawnFloatText(x: number, y: number, text: string, color: string): void {
    this.floatTexts.push({ x, y, text, color, life: 1.0 });
  }

  private isInsideTarget(fish: Species, effectiveR: number, rotation: number): boolean {
    const dx = this.dotX - this.targetX;
    const dy = this.dotY - this.targetY;

    if (fish.targetShape === 'circle') {
      return Math.hypot(dx, dy) <= effectiveR;
    }

    if (fish.targetShape === 'oval') {
      const cos = Math.cos(-rotation);
      const sin = Math.sin(-rotation);
      const lx = dx * cos - dy * sin;
      const ly = dx * sin + dy * cos;
      const rx = effectiveR * 1.18;
      const ry = effectiveR * 0.7;
      return (lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1;
    }

    const poly = getPolygonPoints(fish.targetShape, effectiveR, rotation);
    return pointInPolygon(dx, dy, poly);
  }

  update(dt: number, nowMs: number): void {
    const save = getSave();
    const feedStat = getFeedStat();
    const autoStat = getAutoFeedStat();

    if (this.biteFlashAlpha > 0) {
      this.biteFlashAlpha = Math.max(0, this.biteFlashAlpha - dt * 1.85);
    }

    // 捕獲慶祝演出計時
    if (this.catchSpectacle) {
      this.catchSpectacle.elapsed += dt;
      if (
        this.catchSpectacle.elapsed >= this.catchSpectacle.duration &&
        !this.catchSpectacle.firedCallback
      ) {
        this.catchSpectacle.firedCallback = true;
        this.callbacks.onCatchComplete();
      }
    }

    // 1. 自動靈餵計時
    if (this.activeTab === 'pond' && autoStat.intervalSec > 0 && save.pond.length > 0) {
      this.autoFeedAccum += dt;
      if (this.autoFeedAccum >= autoStat.intervalSec) {
        this.autoFeedAccum = 0;
        this.spawnFeedPellets(2, true);
      }
    }

    // 2. 環境粒子
    for (const p of this.ambients) {
      p.phase += dt * 1.3;
      p.x += (p.vx + Math.sin(p.phase) * 8) * dt;
      p.y += p.vy * dt;
      if (p.y > this.height + 16) {
        p.y = -16;
        p.x = Math.random() * this.width;
      }
      if (p.x < -16) p.x = this.width + 16;
      if (p.x > this.width + 16) p.x = -16;
    }

    // 3. 爆散光點粒子
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vx *= 0.94;
      sp.vy *= 0.94;
      sp.life -= dt * 1.35;
      if (sp.life <= 0) this.sparks.splice(i, 1);
    }

    // 4. 漣漪
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.r += (rp.maxR - rp.r) * 2.8 * dt + 22 * dt;
      rp.alpha = Math.max(0, 1 - rp.r / rp.maxR);
      if (rp.r >= rp.maxR) {
        this.ripples.splice(i, 1);
      }
    }

    // 5. 餌光球與浮動文字
    for (let i = this.baitOrbs.length - 1; i >= 0; i--) {
      const orb = this.baitOrbs[i];
      orb.y -= 28 * dt;
      orb.life -= dt * 0.9;
      if (orb.life <= 0) this.baitOrbs.splice(i, 1);
    }

    for (let i = this.floatTexts.length - 1; i >= 0; i--) {
      const ft = this.floatTexts[i];
      ft.y -= 32 * dt;
      ft.life -= dt * 0.72;
      if (ft.life <= 0) this.floatTexts.splice(i, 1);
    }

    // 6. 魚塘景物物理更新（浮蓮彈回 + 水燈漂流）
    if (this.activeTab === 'pond') {
      if (save.activeDecors.includes('lotus')) {
        for (const pad of this.lotusPads) {
          pad.vx += (pad.homeX - pad.x) * 1.2 * dt;
          pad.vy += (pad.homeY - pad.y) * 1.2 * dt;
          pad.vx *= 0.9;
          pad.vy *= 0.9;
          pad.x += pad.vx * dt;
          pad.y += pad.vy * dt;
          pad.angle += dt * 0.12;
        }
      }
      if (save.activeDecors.includes('lanterns')) {
        for (const ln of this.lanterns) {
          ln.phase += dt * 1.6;
          ln.x += ln.vx * dt;
          ln.y += (ln.vy + Math.sin(ln.phase) * 3) * dt;
          if (ln.x < 40 || ln.x > this.width - 40) ln.vx *= -1;
          if (ln.y < 90 || ln.y > this.height - 150) ln.vy *= -1;
        }
      }
    }

    // 7. 魚塘游動魚群
    if (this.attractPoint && nowMs > this.attractPoint.until) {
      this.attractPoint = null;
    }

    for (const f of this.swimFish) {
      f.phase += dt * 5.2;

      let targetPellet: Pellet | null = null;
      if (this.activeTab === 'pond' && this.pellets.length > 0) {
        let bestDist = Infinity;
        for (const p of this.pellets) {
          const d = Math.hypot(p.x - f.x, p.y - f.y);
          if (d < bestDist) {
            bestDist = d;
            targetPellet = p;
          }
        }
      }

      if (targetPellet) {
        this.steerToward(f, targetPellet.x, targetPellet.y, 4.5 * dt, f.speed * 138 * dt);
        if (Math.hypot(targetPellet.x - f.x, targetPellet.y - f.y) < 18) {
          const idx = this.pellets.indexOf(targetPellet);
          if (idx !== -1) this.pellets.splice(idx, 1);
          this.spawnRipple(f.x, f.y, 92, f.species.colors[0], 2.1);

          if (Math.random() < feedStat.dropRate) {
            const roll = Math.random();
            let baitKey: 'algae' | 'stardust' | 'void' = 'algae';
            let baitLabel = '+1 螢光藻餌';
            let orbColor = '#34d399';

            if (roll < feedStat.voidChance * 0.55) {
              baitKey = 'void';
              baitLabel = '+1 虛空虹餌';
              orbColor = '#fbbf24';
            } else if (roll < feedStat.voidChance + 0.35) {
              baitKey = 'stardust';
              baitLabel = '+1 星塵光餌';
              orbColor = '#e879f9';
            }

            save.baits[baitKey] = (save.baits[baitKey] ?? 0) + 1;
            persistSave();
            this.audio.playFeedSparkle();
            this.baitOrbs.push({ x: f.x, y: f.y, r: 9, color: orbColor, life: 1.0 });
            this.spawnFloatText(f.x, f.y - 14, baitLabel, orbColor);
            this.callbacks.onBaitDropped();
          }
        }
      } else if (
        this.activeTab === 'pond' &&
        this.attractPoint &&
        Math.hypot(this.attractPoint.x - f.x, this.attractPoint.y - f.y) > 28
      ) {
        this.steerToward(
          f,
          this.attractPoint.x,
          this.attractPoint.y,
          2.5 * dt,
          f.speed * 92 * dt,
        );
      } else {
        f.angle += Math.sin(f.phase * 0.25) * 0.012;
        f.x += Math.cos(f.angle) * (f.speed * 52) * dt;
        f.y += Math.sin(f.angle) * (f.speed * 52) * dt;
      }

      // 魚游過時輕推蓮葉
      if (this.activeTab === 'pond' && save.activeDecors.includes('lotus')) {
        for (const pad of this.lotusPads) {
          const dx = pad.x - f.x;
          const dy = pad.y - f.y;
          const d = Math.hypot(dx, dy);
          if (d > 1 && d < pad.r + 28) {
            pad.vx += (dx / d) * 42 * dt;
            pad.vy += (dy / d) * 42 * dt;
          }
        }
      }

      const margin = 52;
      if (f.x < margin || f.x > this.width - margin || f.y < 88 || f.y > this.height - 130) {
        const desired = Math.atan2(this.height * 0.45 - f.y, this.width / 2 - f.x);
        this.steerAngleOnly(f, desired, 2.2 * dt);
      }

      f.trail.push({ x: f.x, y: f.y });
      if (f.trail.length > 22) f.trail.shift();
    }

    // 8. 垂釣狀態更新
    const tilt = this.gyro.sample();
    this.callbacks.onTiltUpdate(tilt.degX, tilt.degY);

    if (this.activeTab === 'fishing' && this.phase === 'WAITING') {
      this.waitRippleTimer -= dt;
      if (this.waitRippleTimer <= 0) {
        this.waitRippleTimer = 0.85 + Math.random() * 0.6;
        this.spawnRipple(this.width / 2, this.height / 2, 110, '#22d3ee', 1.4);
      }
    }

    if (
      this.activeTab === 'fishing' &&
      this.phase === 'REELING' &&
      this.currentFish &&
      !this.catchSpectacle
    ) {
      this.updateReeling(dt, nowMs, tilt.normX, tilt.normY, this.currentFish);
    }
  }

  private steerToward(
    f: SwimFish,
    tx: number,
    ty: number,
    turnRate: number,
    stepDist: number,
  ): void {
    const desiredAng = Math.atan2(ty - f.y, tx - f.x);
    this.steerAngleOnly(f, desiredAng, turnRate);
    f.x += Math.cos(f.angle) * stepDist;
    f.y += Math.sin(f.angle) * stepDist;
  }

  private steerAngleOnly(f: SwimFish, desiredAng: number, turnRate: number): void {
    let diff = desiredAng - f.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    f.angle += diff * turnRate;
  }

  private updateReeling(
    dt: number,
    nowMs: number,
    normX: number,
    normY: number,
    fish: Species,
  ): void {
    this.reelElapsed += dt;
    const t = this.reelElapsed * fish.driftSpeed;
    let driftX = 0;
    let driftY = 0;

    switch (fish.driftPattern) {
      case 'gentle':
        driftX = Math.sin(t * 0.6) * fish.driftAmp * 0.45;
        driftY = Math.sin(t) * fish.driftAmp;
        break;
      case 'orbit':
        driftX = Math.cos(t) * fish.driftAmp;
        driftY = Math.sin(t) * fish.driftAmp;
        break;
      case 'pulse': {
        const pWave = Math.pow(Math.max(0, Math.sin(t * 1.15)), 4);
        const pAng = Math.floor(t * 0.35) * 2.1;
        driftX = Math.cos(pAng) * pWave * fish.driftAmp * 1.45;
        driftY = Math.sin(pAng) * pWave * fish.driftAmp * 1.45;
        break;
      }
      case 'counter':
        driftX = -normX * fish.driftAmp * 1.15 + Math.sin(t) * fish.driftAmp * 0.4;
        driftY = -normY * fish.driftAmp * 1.15 + Math.cos(t * 0.9) * fish.driftAmp * 0.4;
        break;
      case 'figure8':
        driftX = Math.sin(t) * fish.driftAmp * 1.15;
        driftY = Math.sin(t * 2) * fish.driftAmp * 0.72;
        break;
      case 'vortex': {
        const spiralR = fish.driftAmp * (0.65 + 0.45 * Math.sin(t * 0.7));
        driftX = Math.cos(t * 1.35) * spiralR;
        driftY = Math.sin(t * 1.35) * spiralR;
        break;
      }
    }

    const rawDotX = normX * (this.arenaRadius - 10) + driftX;
    const rawDotY = normY * (this.arenaRadius - 10) + driftY;
    const distFromCenter = Math.hypot(rawDotX, rawDotY);
    const maxR = this.arenaRadius - 6;

    const clampedX = distFromCenter > maxR ? (rawDotX / distFromCenter) * maxR : rawDotX;
    const clampedY = distFromCenter > maxR ? (rawDotY / distFromCenter) * maxR : rawDotY;

    this.dotX += (clampedX - this.dotX) * Math.min(1, dt * 14);
    this.dotY += (clampedY - this.dotY) * Math.min(1, dt * 14);

    this.dotTrail.push({ x: this.dotX, y: this.dotY });
    if (this.dotTrail.length > 16) this.dotTrail.shift();

    const sensor = getSensorStat();
    const stageShrink = this.getStageShrink();
    const effectiveR = sensor.radius * fish.targetScale * stageShrink;
    const rotSpeed = 0.45 + this.stageCurrent * 0.22;
    const rotation = fish.targetShape === 'circle' ? 0 : this.reelElapsed * rotSpeed;
    const inside = this.isInsideTarget(fish, effectiveR, rotation);

    if (inside) {
      this.holdProgress = Math.min(1, this.holdProgress + dt / sensor.hold);
      this.audio.updateHold(true, this.holdProgress);

      if (nowMs - this.lastVibeMs > 165) {
        triggerHaptic(getSave().settings.vibe, 'light', 14);
        this.lastVibeMs = nowMs;
      }

      if (this.holdProgress >= 1) {
        this.audio.playStage(this.stageCurrent);
        triggerHaptic(getSave().settings.vibe, 'medium', 35);
        const wx = this.width / 2 + this.targetX;
        const wy = this.height / 2 + this.targetY;
        this.spawnRipple(wx, wy, 140, fish.colors[0], 3);
        this.spawnSparks(wx, wy, 16, fish.colors[0]);
        this.stageCurrent++;
        this.holdProgress = 0;

        if (this.stageCurrent >= this.stageTotal) {
          // #3 觸發捕獲躍水慶祝演出
          this.audio.stopHold();
          this.spawnRipple(this.width / 2, this.height / 2, 260, fish.colors[0], 3.5);
          this.spawnRipple(
            this.width / 2,
            this.height / 2,
            190,
            fish.colors[1] ?? fish.colors[0],
            2.5,
          );
          this.spawnSparks(this.width / 2, this.height / 2, 32, fish.colors[0]);
          this.biteFlashAlpha = 0.75;
          this.catchSpectacle = {
            fish,
            elapsed: 0,
            duration: 0.62,
            firedCallback: false,
          };
          return;
        }
        this.spawnTargetRing();
      }
    } else {
      this.holdProgress = Math.max(0, this.holdProgress - dt * CONFIG.DECAY_RATE);
      this.audio.updateHold(false, 0);
    }

    this.callbacks.onStageProgress(
      Math.min(this.stageCurrent + 1, this.stageTotal),
      this.stageTotal,
      Math.round(this.holdProgress * 100),
      Math.round(fish.targetScale * this.getStageShrink() * 100),
    );
  }

  render(nowMs: number): void {
    const ctx = this.ctx;
    const save = getSave();
    const theme = getActiveTheme();

    // 1. 水景主題背景
    const bgGrad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.36,
      20,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.78,
    );
    bgGrad.addColorStop(0, theme.bgInner);
    bgGrad.addColorStop(0.58, theme.bgMid);
    bgGrad.addColorStop(1, theme.bgOuter);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // 2. 主題環境特效
    this.renderThemeAmbience(ctx, theme.id, nowMs);

    // 3. 池角竹影禪石（在魚群下層）
    if (this.activeTab === 'pond' && save.activeDecors.includes('bamboo')) {
      this.renderBambooDecor(ctx, nowMs);
    }

    // 4. 漣漪
    for (const rp of this.ripples) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
      ctx.strokeStyle = rp.color;
      ctx.globalAlpha = rp.alpha * 0.65;
      ctx.lineWidth = rp.lineWidth;
      ctx.stroke();
      ctx.restore();
    }

    // 5. 游動靈魚：#2 池底模糊投影 + 連續水波絲帶尾跡
    const fishAlpha = this.activeTab === 'pond' ? 0.94 : 0.34;
    for (const f of this.swimFish) {
      if (this.activeTab === 'pond') {
        this.renderFishShadow(ctx, f);
        this.renderFishRibbonTrail(ctx, f, nowMs);
      }

      drawProceduralFish(
        ctx,
        f.x,
        f.y,
        f.angle,
        f.size,
        f.species.colors,
        f.phase,
        fishAlpha,
        f.isShiny,
        f.species.bodyType,
        nowMs,
      );
    }

    // 6. 魚塘景物上層（浮蓮、水燈）、飼料與掉落光球
    if (this.activeTab === 'pond') {
      if (save.activeDecors.includes('lotus')) {
        this.renderLotusPads(ctx, nowMs);
      }
      if (save.activeDecors.includes('lanterns')) {
        this.renderLanterns(ctx);
      }

      for (const p of this.pellets) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = '#34d399';
        ctx.shadowBlur = 10;
        ctx.shadowColor = '#34d399';
        ctx.fill();
        ctx.restore();
      }

      for (const orb of this.baitOrbs) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, orb.life);
        ctx.beginPath();
        ctx.arc(orb.x, orb.y, orb.r, 0, Math.PI * 2);
        ctx.fillStyle = orb.color;
        ctx.shadowBlur = 16;
        ctx.shadowColor = orb.color;
        ctx.fill();
        ctx.restore();
      }

      for (const ft of this.floatTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.life);
        ctx.font = '600 13px "Noto Sans TC", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = ft.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }
    }

    // 7. 垂釣競技圓盤 / 浮標
    if (this.activeTab === 'fishing' && this.phase === 'WAITING') {
      this.renderWaitingBobber(ctx, nowMs);
    } else if (
      this.activeTab === 'fishing' &&
      this.phase === 'REELING' &&
      this.currentFish &&
      !this.catchSpectacle
    ) {
      this.renderReelingArena(ctx, this.currentFish, nowMs);
    }

    // 8. 捕獲躍水放大殘影演出
    if (this.catchSpectacle) {
      this.renderCatchSpectacle(ctx, this.catchSpectacle, nowMs);
    }

    // 9. 爆散光點粒子
    for (const sp of this.sparks) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.color;
      ctx.shadowBlur = 10;
      ctx.shadowColor = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. 上鉤邊緣閃光提示
    if (this.biteFlashAlpha > 0 && this.currentFish) {
      ctx.save();
      ctx.strokeStyle = this.currentFish.colors[0];
      ctx.globalAlpha = this.biteFlashAlpha * 0.72;
      ctx.lineWidth = 14;
      ctx.shadowBlur = 28;
      ctx.shadowColor = this.currentFish.colors[0];
      ctx.strokeRect(0, 0, this.width, this.height);
      ctx.restore();
    }
  }

  private renderFishShadow(ctx: CanvasRenderingContext2D, f: SwimFish): void {
    ctx.save();
    ctx.translate(f.x + 10, f.y + 14);
    ctx.rotate(f.angle);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.shadowBlur = 12;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(0, 0, f.size * 0.95, f.size * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private renderFishRibbonTrail(
    ctx: CanvasRenderingContext2D,
    f: SwimFish,
    nowMs: number,
  ): void {
    if (f.trail.length < 3) return;
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < f.trail.length; i++) {
      const p0 = f.trail[i - 1];
      const p1 = f.trail[i];
      const t = i / f.trail.length;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.lineWidth = t * (f.isShiny ? 5.5 : 3.8);
      ctx.globalAlpha = t * (f.isShiny ? 0.48 : 0.24);
      ctx.strokeStyle = f.isShiny
        ? `hsl(${(nowMs * 0.14 + i * 18) % 360}, 95%, 65%)`
        : f.species.colors[0];
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderBambooDecor(ctx: CanvasRenderingContext2D, nowMs: number): void {
    const sway = Math.sin(nowMs * 0.0008) * 5;
    ctx.save();
    // 右上角墨竹
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.2)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.width - 18, 0);
    ctx.quadraticCurveTo(this.width - 42 + sway, 95, this.width - 62 + sway, 190);
    ctx.stroke();

    ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(this.width - 32 - i * 8 + sway * 0.7, 50 + i * 32);
      ctx.rotate(-0.6 - i * 0.25);
      ctx.beginPath();
      ctx.ellipse(0, 0, 22, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 左下角禪石
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(42, this.height - 155, 38, 22, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(76, this.height - 140, 22, 13, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  private renderLotusPads(ctx: CanvasRenderingContext2D, nowMs: number): void {
    for (const pad of this.lotusPads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, pad.r, pad.notchAngle + 0.25, pad.notchAngle + Math.PI * 2 - 0.25);
      ctx.closePath();
      ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.shadowBlur = 10;
      ctx.shadowColor = 'rgba(52, 211, 153, 0.35)';
      ctx.fill();
      ctx.stroke();

      if (pad.hasFlower) {
        const pulse = 1 + Math.sin(nowMs * 0.002 + pad.r) * 0.08;
        ctx.fillStyle = 'rgba(244, 114, 182, 0.55)';
        ctx.shadowColor = '#f472b6';
        for (let k = 0; k < 6; k++) {
          ctx.save();
          ctx.rotate((k * Math.PI) / 3);
          ctx.beginPath();
          ctx.ellipse(pad.r * 0.28 * pulse, 0, 5.5, 2.8, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
        ctx.fillStyle = '#fde047';
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderLanterns(ctx: CanvasRenderingContext2D): void {
    for (const ln of this.lanterns) {
      ctx.save();
      const glow = ctx.createRadialGradient(ln.x, ln.y, 1, ln.x, ln.y, ln.size * 3.6);
      glow.addColorStop(0, 'rgba(251, 191, 36, 0.38)');
      glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(ln.x, ln.y, ln.size * 3.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(254, 243, 199, 0.85)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.4;
      ctx.shadowBlur = 14;
      ctx.shadowColor = '#fbbf24';
      ctx.beginPath();
      ctx.roundRect(ln.x - ln.size * 0.65, ln.y - ln.size * 0.65, ln.size * 1.3, ln.size * 1.3, 4);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderCatchSpectacle(
    ctx: CanvasRenderingContext2D,
    spec: CatchSpectacle,
    nowMs: number,
  ): void {
    const p = Math.min(1, spec.elapsed / spec.duration);
    const ease = 1 - Math.pow(1 - p, 3);
    const scaleSize = 26 + ease * 46;
    const alpha = 1 - Math.max(0, (p - 0.65) / 0.35);

    ctx.save();
    // 旋轉光陣殘影
    ctx.translate(this.width / 2, this.height / 2);
    ctx.rotate(spec.elapsed * 2.2);
    ctx.strokeStyle = spec.fish.colors[0];
    ctx.globalAlpha = alpha * 0.45;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 54 + ease * 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawProceduralFish(
      ctx,
      this.width / 2,
      this.height / 2 + (1 - ease) * 28,
      -0.18 + Math.sin(p * Math.PI) * 0.14,
      scaleSize,
      spec.fish.colors,
      nowMs * 0.015,
      alpha,
      spec.fish.rarity === 'mythic',
      spec.fish.bodyType,
      nowMs,
    );
  }

  private renderThemeAmbience(
    ctx: CanvasRenderingContext2D,
    themeId: string,
    nowMs: number,
  ): void {
    const cx = this.width / 2;
    const cy = this.height * 0.45;

    ctx.save();
    if (themeId === 'karesansui') {
      ctx.strokeStyle = 'rgba(226, 192, 125, 0.1)';
      ctx.lineWidth = 1.2;
      for (let i = 1; i <= 7; i++) {
        ctx.beginPath();
        ctx.arc(cx, cy, i * 48 + Math.sin(nowMs * 0.0005 + i) * 4, 0, Math.PI * 2);
        ctx.stroke();
      }
      for (const p of this.ambients) {
        ctx.globalAlpha = 0.25 + 0.2 * Math.sin(p.phase);
        ctx.fillStyle = '#e2c07d';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (themeId === 'deep_aurora') {
      const grad = ctx.createLinearGradient(0, 0, this.width, this.height * 0.7);
      grad.addColorStop(0, 'rgba(45, 212, 191, 0.09)');
      grad.addColorStop(0.5, 'rgba(56, 189, 248, 0.08)');
      grad.addColorStop(1, 'rgba(192, 132, 252, 0.09)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 42;
      ctx.lineCap = 'round';
      for (let i = 0; i < 3; i++) {
        const yOff = this.height * (0.2 + i * 0.22);
        ctx.beginPath();
        ctx.moveTo(-40, yOff + Math.sin(nowMs * 0.0005 + i) * 45);
        ctx.bezierCurveTo(
          this.width * 0.35,
          yOff - 55 + Math.cos(nowMs * 0.0007 + i) * 35,
          this.width * 0.65,
          yOff + 65 + Math.sin(nowMs * 0.0006 + i * 2) * 35,
          this.width + 40,
          yOff - 20 + Math.cos(nowMs * 0.0005 + i) * 45,
        );
        ctx.stroke();
      }
    } else if (themeId === 'cyber_sakura') {
      for (const p of this.ambients) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.phase * 0.9);
        ctx.globalAlpha = 0.38;
        ctx.fillStyle = p.hue > 180 ? '#f472b6' : '#f9a8d4';
        ctx.shadowBlur = 8;
        ctx.shadowColor = '#f472b6';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.9, p.r * 0.95, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else {
      for (const p of this.ambients) {
        ctx.globalAlpha = 0.16 + 0.18 * Math.sin(p.phase);
        ctx.fillStyle = p.hue > 180 ? '#22d3ee' : '#818cf8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 0.75, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderWaitingBobber(ctx: CanvasRenderingContext2D, nowMs: number): void {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const pulse = 1 + Math.sin(nowMs * 0.006) * 0.18;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, 34 * pulse, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#22d3ee';
    ctx.shadowBlur = 20;
    ctx.shadowColor = '#22d3ee';
    ctx.fill();
    ctx.restore();
  }

  private renderReelingArena(
    ctx: CanvasRenderingContext2D,
    fish: Species,
    nowMs: number,
  ): void {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const r = this.arenaRadius;
    const sensor = getSensorStat();
    const stageShrink = this.getStageShrink();
    const effectiveR = sensor.radius * fish.targetScale * stageShrink;
    const rotSpeed = 0.45 + this.stageCurrent * 0.22;
    const rotation = fish.targetShape === 'circle' ? 0 : this.reelElapsed * rotSpeed;
    const inside = this.isInsideTarget(fish, effectiveR, rotation);

    ctx.save();

    // #3 史詩 / 神話結界旋轉光陣
    if (fish.rarity === 'mythic' || fish.rarity === 'epic') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(nowMs * (fish.rarity === 'mythic' ? 0.0007 : -0.00045));
      ctx.strokeStyle = fish.colors[0];
      ctx.globalAlpha = fish.rarity === 'mythic' ? 0.24 : 0.14;
      ctx.lineWidth = 1.4;
      const sides = fish.rarity === 'mythic' ? 8 : 6;
      const arrR = r * 1.16;
      ctx.beginPath();
      for (let i = 0; i <= sides; i++) {
        const a = (i * Math.PI * 2) / sides;
        const ax = Math.cos(a) * arrR;
        const ay = Math.sin(a) * arrR;
        if (i === 0) ctx.moveTo(ax, ay);
        else ctx.lineTo(ax, ay);
      }
      ctx.stroke();
      if (fish.rarity === 'mythic') {
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) {
          const a = (i * Math.PI * 2) / 4 + Math.PI / 4;
          const ax = Math.cos(a) * arrR;
          const ay = Math.sin(a) * arrR;
          if (i === 0) ctx.moveTo(ax, ay);
          else ctx.lineTo(ax, ay);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    // 競技圓盤外圈
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(5, 10, 22, 0.42)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 十字參考線與內環
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.5, 0, Math.PI * 2);
    ctx.setLineDash([4, 6]);
    ctx.stroke();
    ctx.setLineDash([]);

    // 目標特殊形狀光環
    const tx = cx + this.targetX;
    const ty = cy + this.targetY;
    const traceTargetShape = () => {
      if (fish.targetShape === 'circle') {
        ctx.beginPath();
        ctx.arc(tx, ty, effectiveR, 0, Math.PI * 2);
      } else if (fish.targetShape === 'oval') {
        ctx.beginPath();
        ctx.ellipse(tx, ty, effectiveR * 1.18, effectiveR * 0.7, rotation, 0, Math.PI * 2);
      } else {
        tracePolygon(ctx, tx, ty, getPolygonPoints(fish.targetShape, effectiveR, rotation));
      }
    };

    traceTargetShape();
    ctx.fillStyle = inside ? 'rgba(34, 211, 238, 0.16)' : 'rgba(255, 255, 255, 0.035)';
    ctx.fill();
    ctx.strokeStyle = inside ? fish.colors[0] : 'rgba(255, 255, 255, 0.42)';
    ctx.lineWidth = inside ? 2.6 : 1.7;
    ctx.shadowBlur = inside ? 18 : 6;
    ctx.shadowColor = fish.colors[0];
    ctx.stroke();

    // 內部蓄力填充波紋
    if (this.holdProgress > 0) {
      ctx.save();
      traceTargetShape();
      ctx.clip();
      ctx.fillStyle = fish.colors[0];
      ctx.globalAlpha = 0.18 + this.holdProgress * 0.3;
      const fillH = effectiveR * 2.4 * this.holdProgress;
      ctx.fillRect(tx - effectiveR * 1.4, ty + effectiveR * 1.2 - fillH, effectiveR * 2.8, fillH);
      ctx.restore();
    }
    ctx.shadowBlur = 0;

    // 外圈進度弧線
    if (this.holdProgress > 0) {
      const arcR =
        fish.targetShape === 'star' || fish.targetShape === 'oval' || fish.targetShape === 'diamond'
          ? effectiveR * 1.26
          : effectiveR + 6;
      ctx.beginPath();
      ctx.arc(tx, ty, arcR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * this.holdProgress);
      ctx.strokeStyle = fish.colors[0];
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.shadowBlur = 14;
      ctx.shadowColor = fish.colors[0];
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // 玩家光點尾跡
    for (let i = 0; i < this.dotTrail.length; i++) {
      const pt = this.dotTrail[i];
      ctx.beginPath();
      ctx.arc(cx + pt.x, cy + pt.y, 4 * (i / this.dotTrail.length), 0, Math.PI * 2);
      ctx.fillStyle = inside ? '#34d399' : '#e879f9';
      ctx.globalAlpha = (i / this.dotTrail.length) * 0.45;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 玩家水平儀亮點
    const px = cx + this.dotX;
    const py = cy + this.dotY;
    const dotPulse = 1 + Math.sin(nowMs * 0.01) * 0.1;
    ctx.beginPath();
    ctx.arc(px, py, 9 * dotPulse, 0, Math.PI * 2);
    ctx.fillStyle = inside ? '#34d399' : '#ffffff';
    ctx.shadowBlur = 18;
    ctx.shadowColor = inside ? '#34d399' : '#22d3ee';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(px, py, 4, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();

    ctx.restore();
  }
}
