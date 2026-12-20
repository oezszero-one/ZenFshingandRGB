# 禪・光釣 (ZEN RGB FISHING) — Antigravity 專案交接規格書

> **給 Antigravity Agent 的指令**：
> 請先閱讀本文件與同目錄下的 `zen_rgb_fishing.html`（若已改名為 `index.html` 則以此為主）。這是一個已完成核心手感驗證（完成度約 60%）的手機端陀螺儀釣魚遊戲原型。你的任務是協助我將這個單檔原型重構、擴充，並最終打包為可上架或實機安裝的行動端 App（推薦使用 Capacitor / Vite 進行封裝，以取得原生陀螺儀與 Taptic Engine 震動支援）。

---

## 1. 專案定位與核心概念
* **遊戲類型**：禪系體感釣魚 × 電子水族箱（放置／輕度收集）
* **美術風格**：**禪系水墨 + RGB 賽博混種**（深墨黑／午夜藍底色、高對比霓虹發光線條、流動光譜魚、水波漣漪）
* **核心差異化**：反轉傳統體感釣魚「大幅度甩竿容易摔手機」的痛點，改為**「動態零點水平儀平衡」**——魚上鉤瞬間自動校準當下握持角度為 `(0, 0)`，玩家只需微微傾斜手機 `±15°`，將發光亮點穩定停留在目標光環內 `1 秒` 即可收竿。

---

## 2. 現有原型已實作功能 (`zen_rgb_fishing.html`)
目前單檔 HTML/CSS/JS 原型已包含完整的核心閉環與本地存檔（`localStorage`，Key: `zen_rgb_fishing_save_v2`）：

1. **垂釣系統 (Fishing Tab)**
   * 4 種魚餌切換：`基礎米餌 (∞)`、`螢光藻餌`、`星塵光餌`、`虛空虹餌`。
   * **動態零點陀螺儀校準**：支援 iOS `DeviceOrientationEvent.requestPermission()` 與 Android 靜默授權；無陀螺儀環境自動降級為「觸控拖曳模擬」。
   * **5 種魚種漂移個性 (`driftPattern`)**：`gentle`（呼吸微漂）、`orbit`（緩慢畫圓）、`pulse`（節奏脈衝）、`counter`（反向微拉）、`figure8`（無限 ∞ 游動）。
   * **結算驚喜機制**：隨機尺寸（cm）、`NEW RECORD!` 破紀錄標記、8% 機率 `✨ 異色光譜 (Shiny RGB)` 變體（2 倍售價＋動態彩虹外觀）。
2. **魚塘系統 (Pond Tab)**
   * 程序化繪製游動魚群（Canvas 2D）與尾跡光點。
   * **以魚釣魚閉環**：免費撒基礎飼料餵魚，魚群追逐進食後有機率掉落特殊魚餌。
   * **禪系互動**：點擊水面產生隨機 RGB 漣漪並吸引魚群靠近；支援「✦ 純觀賞模式 (Zen Mode)」一鍵隱藏全部 UI（雙擊退出）。
3. **靈魚圖鑑 (Dex Tab)**
   * 8 種禪系 RGB 魚種收集進度、未解鎖魚餌提示、歷史最大尺寸、捕獲次數與異色光譜標記。
4. **靈境工坊 (Upgrades Tab)**
   * 消耗賣魚金幣升級 3 條路線：`感應校準`（判定圈大小／停留秒數）、`魚塘擴建`（魚隻容量）、`靈餌萃取`（餵魚掉落特殊餌機率與稀有度）。
5. **感官與獨立開關**
   * 純 Web Audio API 合成的五聲音階空靈音效 + 棕噪音模擬流水白噪音。
   * 頂部三獨立開關：`🔊 音效`、`🌊 流水白噪音`、`📳 震動`（偏好自動存檔）。

---

## 3. 核心技術參數（請保留或微調）
```json
{
  "MAX_TILT_DEG": 15,
  "DECAY_RATE": 0.75,
  "GYRO_SMOOTHING": 0.15,
  "WAIT_MIN_MS": 2000,
  "WAIT_MAX_MS": 4000,
  "FEED_COOLDOWN_MS": 3000,
  "SHINY_CHANCE": 0.08
}
```

---

## 4. 建議給 Antigravity 的下一步開發路線 (Roadmap)

### Phase 1：專案架構模組化
- [ ] 使用 **Vite + TypeScript**（或維持輕量 Vanilla JS 模組）將 `zen_rgb_fishing.html` 拆分為：
  - `src/data/`（魚種、魚餌、升級數值表）
  - `src/engine/gyro.ts`（陀螺儀與動態零點校準）
  - `src/engine/audio.ts`（Web Audio 合成與白噪音）
  - `src/engine/renderer.ts`（Canvas 魚群與水墨 RGB 渲染）
  - `src/store/save.ts`（存檔與狀態管理）

### Phase 2：打包為行動端 App（解決瀏覽器限制）
- [ ] 整合 **Capacitor**（支援 iOS / Android）：
  - 使用 `@capacitor/haptics` 取代 `navigator.vibrate`，讓 **iPhone (Taptic Engine)** 也能擁有細膩的上鉤與鎖定震動回饋。
  - 使用 `@capacitor/motion` 確保原生級陀螺儀取樣率。
  - 設定 App 全螢幕、鎖定直向（Portrait）與螢幕常亮（Keep Awake，特別是在魚塘純觀賞模式）。

### Phase 3：內容與視覺深化
- [ ] 新增更多魚種與「水景主題」（如：墨色枯山水、深海極光、賽博櫻花池）於工坊解鎖。
- [ ] 魚塘加入離線收益或自動餵食機制，強化放置陪伴感。
- [ ] 優化不同魚種的程序化外型差異（長條型鰻魚、寬鰭鬥魚、傘狀水母等）。

---

## 5. 啟動提示詞範例（可直接貼給 Antigravity）
> 「請閱讀 `ANTIGRAVITY_HANDOFF.md` 與 `zen_rgb_fishing.html`。幫我建立一個 Vite 專案架構，將這個單檔原型無損拆分成模組化結構，並準備好 Capacitor 的基本設定，讓我可以繼續擴充功能並打包成手機 App。」