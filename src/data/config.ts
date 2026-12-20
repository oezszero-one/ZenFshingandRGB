export const SAVE_KEY = 'zen_rgb_fishing_save_v2';

export const CONFIG = {
  MAX_TILT_DEG: 15,         // ±15° 對應競技圓盤邊緣
  DECAY_RATE: 0.75,         // 離開目標光環時的進度衰減速度
  GYRO_SMOOTHING: 0.15,     // 陀螺儀平滑濾波係數
  WAIT_MIN_MS: 2000,        // 等待上鉤最短毫秒
  WAIT_MAX_MS: 4000,        // 等待上鉤最長毫秒
  FEED_COOLDOWN_MS: 3000,   // 餵魚冷卻 3 秒
  SHINY_CHANCE: 0.08,       // 8% 異色光譜機率
  OFFLINE_MIN_SEC: 60,      // 最少離線 60 秒才觸發結算
  OFFLINE_CAP_SEC: 28800,   // 離線收益上限 8 小時
} as const;
