export class ZenAudio {
  private ctx: AudioContext | null = null;
  public enabled = true;
  public noiseEnabled = false;

  private holdOsc: OscillatorNode | null = null;
  private holdGain: GainNode | null = null;
  private noiseNode: AudioBufferSourceNode | null = null;
  private noiseGain: GainNode | null = null;

  // 五聲音階頻率 (C5 D5 E5 G5 A5 C6)
  private readonly scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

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
    if (this.noiseEnabled && !this.noiseNode) {
      this.startNoise();
    }
  }

  startNoise(): void {
    if (!this.ctx || this.noiseNode) return;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;

    // 柔和棕噪音模擬流水聲
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 2.2;
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.075, this.ctx.currentTime + 0.6);

    src.connect(filter).connect(gain).connect(this.ctx.destination);
    src.start();
    this.noiseNode = src;
    this.noiseGain = gain;
  }

  stopNoise(): void {
    if (this.noiseNode && this.noiseGain && this.ctx) {
      try {
        this.noiseGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.15);
        const node = this.noiseNode;
        window.setTimeout(() => {
          try {
            node.stop();
          } catch {
            // 忽略已停止
          }
        }, 320);
      } catch {
        // 忽略音訊節點錯誤
      }
      this.noiseNode = null;
      this.noiseGain = null;
    }
  }

  setNoise(on: boolean): void {
    this.noiseEnabled = on;
    if (on) {
      this.init();
      this.startNoise();
    } else {
      this.stopNoise();
    }
  }

  playTone(
    freq: number,
    type: OscillatorType = 'sine',
    dur = 0.4,
    vol = 0.16,
    delay = 0,
  ): void {
    if (!this.enabled || !this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.02);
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

  playBite(): void {
    this.init();
    this.playTone(261.63, 'triangle', 0.35, 0.18, 0);
    this.playTone(523.25, 'sine', 0.55, 0.2, 0.06);
    this.playTone(783.99, 'sine', 0.7, 0.14, 0.14);
  }

  updateHold(active: boolean, progress: number): void {
    if (!this.enabled || !this.ctx || !active) {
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
    this.holdGain.gain.setTargetAtTime(0.06 + progress * 0.06, this.ctx.currentTime, 0.05);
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
    const notes = [659.25, 880, 1046.5];
    notes.forEach((f, i) => this.playTone(f, 'sine', 0.35, 0.08, i * 0.05));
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
