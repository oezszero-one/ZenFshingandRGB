# 禪・光釣 (ZEN RGB FISHING)

禪系體感陀螺儀釣魚 × RGB 電子水族箱，從單檔原型重構進化為 **Vite + TypeScript + Tailwind CSS v4 + Capacitor-ready** 模組化專案。

## 進化特色

- **模組化架構**：拆分 `src/data/`、`src/types/`、`src/store/`、`src/engine/`、`src/ui/`，完整相容既有存檔鍵 `zen_rgb_fishing_save_v2`。
- **動態零點水平儀釣法**：魚上鉤瞬間自動校準當下握持角度為 `(0, 0)`，支援 iOS `DeviceOrientationEvent.requestPermission()` 與無陀螺儀環境的觸控拖曳降級操控。
- **12 種靈魚 & 專屬外型**：保留原本 8 種魚種，新增「櫻光蝶魚」「稜鏡鸚鵡螺」「墨曜龍錦鯉」「極光鯨靈」；每種魚具備獨立程序化外型（錦鯉、琉璃魚、竹葉鯛、水母、鬥魚、金魚、鰻魚、鸚鵡螺、龍魚、鯨靈）與 6 種漂移個性（含全新 `vortex` 螺旋漩渦）。
- **4 種水景主題（工坊解鎖）**：午夜墨池、墨色枯山水、深海極光、賽博櫻花池，各有獨立動態環境特效。
- **自動靈餵 & 離線收益**：工坊新增「自動靈餵」升級路線，解鎖魚塘自動投餌與離線靜心金幣／特殊魚餌萃取結算。
- **感官與原生橋接**：純 Web Audio API 五聲音階合成 + 棕噪音流水白噪音；`src/engine/native.ts` 預留 Capacitor `Haptics` 與 `KeepAwake` 橋接並優雅降級回瀏覽器 API。
- **PWA 支援**：內建 `public/manifest.json` 與霓虹錦鯉 `public/icon.svg`。

## 本地開發

> **提示**：若專案位於 Google Drive 雲端硬碟資料夾內，直接執行 `npm install` 可能遇到虛擬檔案系統的 `EBADF` 寫入錯誤。建議將專案複製到本機 SSD（例如 `G:\` 或 `C:\dev\`）後再執行安裝與開發指令。

```bash
npm install
npm run dev       # 啟動開發伺服器
npm run typecheck # TypeScript 型別檢查
npm run build     # 打包至 dist/
```

## 打包為手機 App (Capacitor)

```bash
npm install @capacitor/core @capacitor/cli @capacitor/haptics @capacitor-community/keep-awake
npx cap add android   # 或 ios
npm run build
npx cap sync
npx cap open android  # 或 ios
```

## 目錄結構

```text
src/
  data/         # 設定、魚餌、12 種魚種、4 條升級、4 種水景主題
  engine/       # 音訊合成、陀螺儀、程序化魚群渲染、Canvas 主引擎、原生橋接
  store/        # localStorage 存檔與離線收益計算
  styles/       # Tailwind CSS v4 與玻璃擬態樣式
  types/        # TypeScript 型別定義
  ui/           # DOM 控制器與圖鑑/工坊/彈窗渲染
public/         # PWA manifest 與 icon.svg
```
