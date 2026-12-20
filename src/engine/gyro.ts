import { CONFIG } from '../data/config';

export interface TiltReading {
  normX: number;
  normY: number;
  degX: number;
  degY: number;
}

type PermissionableDeviceOrientation = typeof DeviceOrientationEvent & {
  requestPermission?: () => Promise<'granted' | 'denied'>;
};

export class GyroController {
  public active = false;
  public touchActive = false;

  private rawBeta = 0;
  private rawGamma = 0;
  private zeroBeta = 0;
  private zeroGamma = 0;
  private smoothX = 0;
  private smoothY = 0;
  private touchNormX = 0;
  private touchNormY = 0;
  private attached = false;
  private onModeChange?: (gyroActive: boolean) => void;

  private readonly boundOrientation = (e: DeviceOrientationEvent) => {
    if (typeof e.beta === 'number' && typeof e.gamma === 'number') {
      if (!this.active) {
        this.active = true;
        this.zeroBeta = e.beta;
        this.zeroGamma = e.gamma;
        this.onModeChange?.(true);
      }
      this.rawBeta = e.beta;
      this.rawGamma = e.gamma;
    }
  };

  constructor(onModeChange?: (gyroActive: boolean) => void) {
    this.onModeChange = onModeChange;
  }

  async requestPermission(): Promise<boolean> {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      return false;
    }

    const DOE = window.DeviceOrientationEvent as PermissionableDeviceOrientation;
    if (typeof DOE.requestPermission === 'function') {
      try {
        const res = await DOE.requestPermission();
        if (res === 'granted') {
          this.attach();
          return true;
        }
        return false;
      } catch {
        return false;
      }
    }

    this.attach();
    return true;
  }

  attach(): void {
    if (this.attached) return;
    window.addEventListener('deviceorientation', this.boundOrientation, true);
    this.attached = true;
  }

  setDynamicZero(): void {
    if (this.active) {
      this.zeroBeta = this.rawBeta;
      this.zeroGamma = this.rawGamma;
      this.smoothX = 0;
      this.smoothY = 0;
    } else {
      this.touchNormX = 0;
      this.touchNormY = 0;
    }
  }

  resetTouch(): void {
    this.touchActive = false;
    this.touchNormX = 0;
    this.touchNormY = 0;
  }

  updateTouchFromPoint(
    clientX: number,
    clientY: number,
    centerX: number,
    centerY: number,
    arenaRadius: number,
  ): void {
    const dx = clientX - centerX;
    const dy = clientY - centerY;
    const r = Math.max(40, arenaRadius);
    const nx = dx / r;
    const ny = dy / r;
    const len = Math.hypot(nx, ny);
    if (len > 1) {
      this.touchNormX = nx / len;
      this.touchNormY = ny / len;
    } else {
      this.touchNormX = nx;
      this.touchNormY = ny;
    }
  }

  sample(): TiltReading {
    if (this.active && !this.touchActive) {
      const relGamma = this.rawGamma - this.zeroGamma;
      const relBeta = this.rawBeta - this.zeroBeta;

      const clampedX = Math.max(-CONFIG.MAX_TILT_DEG, Math.min(CONFIG.MAX_TILT_DEG, relGamma));
      const clampedY = Math.max(-CONFIG.MAX_TILT_DEG, Math.min(CONFIG.MAX_TILT_DEG, relBeta));

      const targetNX = clampedX / CONFIG.MAX_TILT_DEG;
      const targetNY = clampedY / CONFIG.MAX_TILT_DEG;

      this.smoothX += (targetNX - this.smoothX) * CONFIG.GYRO_SMOOTHING;
      this.smoothY += (targetNY - this.smoothY) * CONFIG.GYRO_SMOOTHING;

      return {
        normX: this.smoothX,
        normY: this.smoothY,
        degX: Math.round(this.smoothX * CONFIG.MAX_TILT_DEG),
        degY: Math.round(this.smoothY * CONFIG.MAX_TILT_DEG),
      };
    }

    this.smoothX += (this.touchNormX - this.smoothX) * 0.28;
    this.smoothY += (this.touchNormY - this.smoothY) * 0.28;

    return {
      normX: this.smoothX,
      normY: this.smoothY,
      degX: Math.round(this.smoothX * CONFIG.MAX_TILT_DEG),
      degY: Math.round(this.smoothY * CONFIG.MAX_TILT_DEG),
    };
  }
}
