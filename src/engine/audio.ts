import { BGM_TRACKS } from '../data/bgm';
import type { AmbientType } from '../types/game';

export class ZenAudio {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public sfxVolume = 0.85;
  public ambientType: AmbientType = 'off';
  public bgmTrackId = 'off';
  public bgmVolume = 0.45;

  private holdOsc: OscillatorNode | null = null;
  private holdGain: GainNode | null = null;

  // 環境音節點
  private ambientSource: AudioNode | null = null;
  private ambientOscs: OscillatorNode[] = [];
  private ambientGain: GainNode | null = null;
  private rainDropTimer: number | null = null;

  // 合成 BGM 排程
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  // 外部 / 自訂音檔 BGM 元素
  private bgmAudioEl: HTMLAudioElement | null = null;
  private customObjectUrl: string | null = null;
  public customFileName: string | null = null;

  // 五聲音階頻率 (C5 D5 E5 G5 A5 C6)
  private readonly scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
  private readonly lowScale = [261.63, 293.66, 329.63, 392.0, 440.0];

  init(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (this.ambientType !== 'off' && !this.ambientGain) {
      this.startAmbient(this.ambientType);
    }
    if (this.bgmTrackId !== 'off' && !this.bgmTimer && (!this.bgmAudioEl || this.bgmAudioEl.paused)) {
      this.startBgm(this.bgmTrackId);
    }
  }

  setSfxVolume(vol: number): void {
    this.sfxVolume = Math.max(0, Math.min(1, vol));
  }

  setBgmVolume(vol: number): void {
    this.bgmVolume = Math.max(0, Math.min(1, vol));
    if (this.bgmAudioEl) {
      this.bgmAudioEl.volume = this.bgmVolume;
    }
  }

  setAmbient(type: AmbientType): void {
    this.ambientType = type;
    this.stopAmbient();
    if (type !== 'off') {
      this.init();
      this.startAmbient(type);
    }
  }

  private stopAmbient(): void {
    if (this.rainDropTimer) {
      window.clearInterval(this.rainDropTimer);
      this.rainDropTimer = null;
    }
    if (this.ambientGain && this.ctx) {
      try {
        this.ambientGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.14);
      } catch {
        // 忽略
      }
    }
    const src = this.ambientSource;
    const oscs = this.ambientOscs;
    this.ambientSource = null;
    this.ambientOscs = [];
    this.ambientGain = null;

    window.setTimeout(() => {
      try {
        if (src && 'stop' in src) (src as AudioBufferSourceNode).stop();
      } catch {
        // 忽略
      }
      for (const o of oscs) {
        try {
          o.stop();
        } catch {
          // 忽略
        }
      }
    }, 300);
  }

  private startAmbient(type: AmbientType): void {
    if (!this.ctx || type === 'off') return;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    gain.connect(this.ctx.destination);
    this.ambientGain = gain;

    if (type === 'stream' || type === 'rain') {
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;

      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        if (type === 'stream') {
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 2.2;
        } else {
          data[i] = (lastOut + 0.08 * white) / 1.08;
          lastOut = data[i];
          data[i] *= 1.5;
        }
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = type === 'stream' ? 'lowpass' : 'bandpass';
      filter.frequency.value = type === 'stream' ? 420 : 1200;
      filter.Q.value = type === 'stream' ? 0.7 : 0.6;

      gain.gain.linearRampToValueAtTime(type === 'stream' ? 0.075 : 0.05, this.ctx.currentTime + 0.6);
      src.connect(filter).connect(gain);
      src.start();
      this.ambientSource = src;

      if (type === 'rain') {
        this.rainDropTimer = window.setInterval(() => {
          if (!this.ctx || this.ambientType !== 'rain') return;
          if (Math.random() < 0.45) {
            const f = 900 + Math.random() * 1400;
            const t = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(f, t);
            osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.08);
            g.gain.setValueAtTime(0.0001, t);
            g.gain.linearRampToValueAtTime(0.015, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
            osc.connect(g).connect(this.ctx.destination);
            osc.start(t);
            osc.stop(t + 0.11);
          }
        }, 420);
      }
    } else if (type === 'deep') {
      const osc1 = this.ctx.createOscillator();
      const osc2 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.value = 65.41; // C2
      osc2.frequency.value = 98.0;  // G2

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 180;

      gain.gain.linearRampToValueAtTime(0.055, this.ctx.currentTime + 1.0);
      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      osc1.start();
      osc2.start();
      this.ambientOscs = [osc1, osc2];
    }
  }

  setBgm(trackId: string): void {
    this.bgmTrackId = trackId;
    this.stopBgm();
    if (trackId !== 'off') {
      this.init();
      this.startBgm(trackId);
    }
  }

  loadCustomBgmFile(file: File): void {
    if (this.customObjectUrl) {
      URL.revokeObjectURL(this.customObjectUrl);
    }
    this.customObjectUrl = URL.createObjectURL(file);
    this.customFileName = file.name;
    this.setBgm('custom_local');
  }

  private stopBgm(): void {
    if (this.bgmTimer) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.bgmAudioEl) {
      this.bgmAudioEl.pause();
      this.bgmAudioEl.currentTime = 0;
    }
  }

  private startBgm(trackId: string): void {
    if (trackId === 'off') return;
    const trackDef = BGM_TRACKS.find((t) => t.id === trackId);

    // 外部音檔或使用者自訂本機音檔
    const url = trackId === 'custom_local' ? this.customObjectUrl : trackDef?.url ?? null;
    if (url) {
      if (!this.bgmAudioEl) {
        this.bgmAudioEl = new Audio();
        this.bgmAudioEl.loop = true;
      }
      this.bgmAudioEl.src = url;
      this.bgmAudioEl.volume = this.bgmVolume;
      void this.bgmAudioEl.play().catch(() => {
        // 等待下一次使用者互動後解鎖播放
      });
      return;
    }

    if (!this.ctx) return;
    this.bgmStep = 0;

    if (trackId === 'zen_pentatonic') {
      const pattern = [0, 2, 4, 3, 2, 1, 0, 4];
      this.bgmTimer = window.setInterval(() => {
        if (!this.ctx || this.bgmTrackId !== 'zen_pentatonic') return;
        const vol = this.bgmVolume * 0.14;
        if (vol <= 0.001) return;
        const idx = pattern[this.bgmStep % pattern.length];
        const freq = this.scale[idx];
        this.playRawTone(freq, 'sine', 1.6, vol, 0);
        if (this.bgmStep % 4 === 0) {
          this.playRawTone(this.lowScale[idx % this.lowScale.length], 'triangle', 2.4, vol * 0.55, 0);
        }
        this.bgmStep++;
      }, 1150);
    } else if (trackId === 'night_cyber') {
      const chords = [
        [220, 261.63, 329.63], // Am
        [174.61, 220, 261.63], // F
        [196.0, 246.94, 293.66], // G
        [164.81, 196.0, 246.94], // Em
      ];
      const playChord = () => {
        if (!this.ctx || this.bgmTrackId !== 'night_cyber') return;
        const vol = this.bgmVolume * 0.075;
        if (vol <= 0.001) return;
        const chord = chords[this.bgmStep % chords.length];
        chord.forEach((f, i) => {
          this.playRawTone(f, 'sine', 3.4, vol, i * 0.08);
        });
        this.playRawTone(chord[2] * 2, 'sine', 1.5, vol * 0.45, 0.9);
        this.bgmStep++;
      };
      playChord();
      this.bgmTimer = window.setInterval(playChord, 3200);
    }
  }

  private playRawTone(
    freq: number,
    type: OscillatorType,
    dur: number,
    vol: number,
    delay: number,
  ): void {
    if (!this.ctx || vol <= 0.0001) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  playTone(
    freq: number,
    type: OscillatorType = 'sine',
    dur = 0.4,
    vol = 0.16,
    delay = 0,
  ): void {
    if (!this.enabled || !this.ctx || this.sfxVolume <= 0) return;
    const finalVol = vol * this.sfxVolume;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(finalVol, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.04);
  }

  playCast(): void {
    this.init();
    this.playTone(392, 'sine', 0.35, 0.11, 0);
    this.playTone(587.33, 'sine', 0.45, 0.12, 0.08);
  }

  /** 更具辨識度的雙響上鉤鐘鳴提示 */
  playBite(): void {
    this.init();
    this.playTone(196, 'triangle', 0.55, 0.22, 0);
    this.playTone(523.25, 'sine', 0.45, 0.24, 0.03);
    this.playTone(783.99, 'sine', 0.55, 0.2, 0.12);
    this.playTone(1046.5, 'sine', 0.75, 0.16, 0.2);
  }

  updateHold(active: boolean, progress: number): void {
    if (!this.enabled || !this.ctx || !active || this.sfxVolume <= 0) {
      this.stopHold();
      return;
    }
    if (!this.holdOsc || !this.holdGain) {
      this.holdOsc = this.ctx.createOscillator();
      this.holdGain = this.ctx.createGain();
      this.holdOsc.type = 'sine';
      this.holdOsc.frequency.setValueAtTime(360, this.ctx.currentTime);
      this.holdGain.gain.setValueAtTime(0.001, this.ctx.currentTime);
      this.holdOsc.connect(this.holdGain).connect(this.ctx.destination);
      this.holdOsc.start();
    }
    const targetFreq = 360 + progress * 340;
    this.holdOsc.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.05);
    this.holdGain.gain.setTargetAtTime(
      (0.06 + progress * 0.06) * this.sfxVolume,
      this.ctx.currentTime,
      0.05,
    );
  }

  stopHold(): void {
    if (this.holdOsc && this.holdGain && this.ctx) {
      try {
        this.holdGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.04);
        const osc = this.holdOsc;
        window.setTimeout(() => {
          try {
            osc.stop();
          } catch {
            // 忽略
          }
        }, 120);
      } catch {
        // 忽略
      }
    }
    this.holdOsc = null;
    this.holdGain = null;
  }

  playStage(stageIdx: number): void {
    this.init();
    const f = this.scale[stageIdx % this.scale.length];
    this.playTone(f, 'sine', 0.45, 0.18, 0);
    this.playTone(f * 1.5, 'sine', 0.55, 0.09, 0.06);
  }

  playCatch(): void {
    this.init();
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.playTone(freq, 'sine', 0.85, 0.14, i * 0.09);
    });
  }

  playFeedSparkle(): void {
    this.init();
    [659.25, 880, 1046.5].forEach((f, i) => this.playTone(f, 'sine', 0.35, 0.08, i * 0.05));
  }

  playRipple(): void {
    this.init();
    const f = this.scale[Math.floor(Math.random() * 4)];
    this.playTone(f, 'sine', 0.3, 0.05, 0);
  }

  playUpgrade(): void {
    this.init();
    this.playTone(587.33, 'triangle', 0.3, 0.12, 0);
    this.playTone(880, 'sine', 0.5, 0.14, 0.08);
    this.playTone(1174.66, 'sine', 0.65, 0.1, 0.16);
  }
}
