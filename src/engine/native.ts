type HapticStyle = 'light' | 'medium' | 'heavy' | 'success';

interface CapacitorHapticsPlugin {
  impact?: (opts: { style: 'LIGHT' | 'MEDIUM' | 'HEAVY' }) => Promise<void>;
  notification?: (opts: { type: 'SUCCESS' | 'WARNING' | 'ERROR' }) => Promise<void>;
  vibrate?: (opts: { duration: number }) => Promise<void>;
}

interface CapacitorKeepAwakePlugin {
  keepAwake?: () => Promise<void>;
  allowSleep?: () => Promise<void>;
}

interface CapacitorGlobal {
  Plugins?: {
    Haptics?: CapacitorHapticsPlugin;
    KeepAwake?: CapacitorKeepAwakePlugin;
  };
}

let wakeLockSentinel: WakeLockSentinel | null = null;

function getCapacitorPlugins(): CapacitorGlobal['Plugins'] | undefined {
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor?.Plugins;
}

export function triggerHaptic(
  enabled: boolean,
  style: HapticStyle,
  webPattern: number | number[],
): void {
  if (!enabled) return;

  const haptics = getCapacitorPlugins()?.Haptics;
  if (haptics) {
    try {
      if (style === 'success' && haptics.notification) {
        void haptics.notification({ type: 'SUCCESS' });
        return;
      }
      if (haptics.impact) {
        const capStyle =
          style === 'heavy' ? 'HEAVY' : style === 'medium' ? 'MEDIUM' : 'LIGHT';
        void haptics.impact({ style: capStyle });
        return;
      }
    } catch {
      // 降級回網頁 API
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(webPattern);
    } catch {
      // 部分瀏覽器不支援
    }
  }
}

export async function setKeepAwake(on: boolean): Promise<void> {
  const keepAwakePlugin = getCapacitorPlugins()?.KeepAwake;
  if (keepAwakePlugin) {
    try {
      if (on) {
        await keepAwakePlugin.keepAwake?.();
      } else {
        await keepAwakePlugin.allowSleep?.();
      }
      return;
    } catch {
      // 降級回 Web Wake Lock
    }
  }

  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;

  try {
    if (on) {
      if (!wakeLockSentinel) {
        wakeLockSentinel = await navigator.wakeLock.request('screen');
        wakeLockSentinel.addEventListener('release', () => {
          wakeLockSentinel = null;
        });
      }
    } else if (wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch {
    // 使用者裝置或省電模式可能拒絕螢幕常亮
  }
}
