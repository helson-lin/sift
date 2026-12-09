<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Sift 應用程式圖示">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  一款小巧原生的跨平台桌面工具（支援 macOS、Windows 與 Linux），用於洞察、清理和整理資料夾，且永不永久刪除使用者檔案。
</p>

<p align="center">
  <a href="https://github.com/helson-lin/sift/actions/workflows/ci.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/helson-lin/sift/actions/workflows/release.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/release.yml/badge.svg" alt="Release"></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="Platforms: macOS, Windows, Linux">
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License"></a>
</p>

<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <strong>繁體中文</strong> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.es.md">Español</a>
</p>

Sift 在原生的 [MyGo](https://github.com/egoist/mygo) 視窗中結合了 Go 檔案系統引擎與 React 介面。所有掃描皆在本地完成，清楚呈現空間佔用、保守推薦可清理項目、支援選用的背景自動整理，並在執行任何變更前提供完整預覽。

<p align="center">
  <img src="assets/demo.gif" width="420" alt="Sift 示範">
</p>

## 下載與安裝

針對 **macOS**、**Windows** 與 **Linux** 的預編譯安裝套件會透過 [GitHub Releases](https://github.com/helson-lin/sift/releases) 自動發佈：

| 平台 | 架構 | 套件格式 |
|---|---|---|
| **macOS** | 通用封裝（`arm64` + `amd64`） | `sift-<version>.dmg` |
| **Windows** | `amd64`、`arm64` | `sift-setup-<version>-<arch>.exe`（NSIS 安裝程式）、`sift-<version>-windows-<arch>-portable.zip`（可攜版） |
| **Linux** | `amd64`、`arm64` | `.deb`、`.rpm`、`.tar.gz`（內含 `install.sh`） |

> **Linux 執行說明：** `.deb` 與 `.rpm` 套件會自動宣告 GTK 與 WebKitGTK 相依套件；若直接執行 `.tar.gz` 解壓包，請確認系統已安裝 GTK 3 與 WebKitGTK（`webkit2gtk-4.1`）。

## 功能特色

- **磁碟首頁與智慧體檢** — 首頁顯示已掛載磁碟容量卡片，提供一鍵「智慧體檢」（精選快取 + 高頻使用者資料夾）、主目錄深度掃描（`~`）、快捷資料夾與近期記錄。
- **資料夾概覽與沉睡熱力圖** — 顯示檔案與資料夾數量、總容量、類型分佈、直接子項容量統計，以及可互動的 6 個月 / 1 年沉睡熱力圖。
- **保守的清理建議** — 對安裝包、陳舊檔案、螢幕截圖、暫存檔、空資料夾與建置產物進行評分，明確區分 `safe`（可安全清理）與 `review`（需確認）。
- **重複檔案偵測** — 透過容量分組、抽樣雜湊與完整 SHA-256 驗證辨識相同檔案，同時避免不必要的磁碟讀取。
- **大型檔案探索** — 列出目前掃描範圍中體積最大的未受保護檔案。
- **跨平台快速清理** — macOS 提供精選使用者/開發快取體檢（嚴格排除 Apple 關鍵系統路徑）；Windows 提供 C 槽快速清理。
- **僅移至垃圾桶 / 資源回收筒** — 選取項目先經後端核對預覽，再透過系統原生垃圾桶 API 移入，永不永久刪除。
- **資料夾整理與復原** — 支援依類型（`by_type`）、依年月（`by_date`）或混合策略（`hybrid`）預演整理；支援包含子資料夾、單檔排除、衝突安全重新命名及持久化復原。
- **背景自動整理與系統匣** — 支援依資料夾顯式啟用監聽規則（`auto` 自動整理或 `notify` 僅通知），內建暫存下載過濾、兩階段穩定性探測、選單列/系統匣控制、桌面通知與獨立的單筆復原歷史。
- **響應式寬螢幕介面** — 從精巧的 `400 px` 視窗平滑擴展至雙欄工作區，寬螢幕（`≥ 780 px`）下設定介面自動收斂為右側滑出抽屜。
- **八種語言與主題** — 支援繁/簡體中文、英語、日語、韓語、德語、法語與西班牙語，並支援系統/淺色/深色主題與持久化白名單。

## 安全模型

Sift 直接處理真實的使用者檔案，因此安全性是架構的核心設計，而非事後補上的確認對話框。

1. **掃描嚴格唯讀。** 資料夾掃描、智慧體檢與快取掃描絕不修改檔案系統內容。
2. **自動選取維持保守。** 只有標記為 `safe` 的候選項目會被自動勾選，`review` 項目始終需要明確確認。
3. **受保護路徑集中過濾。** 系統目錄、憑證目錄、使用者主目錄根路徑與白名單路徑會統一排除在建議與變更之外。
4. **清理僅使用系統垃圾桶。** 正式清理一律呼叫 `mygo.Shell.TrashItem`，絕不使用永久刪除 API。
5. **保護規則雙重驗證。** 清理、手動整理與背景自動整理皆會在預覽/規劃與實際變更前各自重新驗證路徑保護。
6. **整理完全可逆。** 手動批次與背景自動整理皆避免覆蓋現有檔案、記錄成功移動，並分別保存復原歷史。
7. **不穿透符號連結。** 掃描與整理均不跟隨符號連結，防止走訪迴圈與路徑逸出。

所有分析均於本機獨立執行，本儲存庫不包含任何遠端分析服務或帳號系統。

## 運作流程

### 1. 選取與掃描

從首頁磁碟卡片啟動掃描或一鍵執行**智慧體檢**，亦可將資料夾拖入視窗或由頂列選單選取目標。Sift 會串流回報進度並收集檔案中繼資料、目錄大小、分類與重複檔案證據。

### 2. 檢視與清理

依條件篩選建議、檢視大型檔案與重複群組、於 macOS 按空白鍵快速預覽，並調整選取項目。核對抽屜會顯示經後端重新驗證的清理預覽（含受保護攔截項目），確認後才會移至系統垃圾桶。

### 3. 整理、背景監聽與復原

切換至**整理**模式，選擇 `by_type`、`by_date` 或 `hybrid` 並預覽目標目錄樹後套用。針對下載資料夾等常駐位置，可在**設定 → 背景自動整理**新增監聽規則，於新檔案寫入穩定後自動分類或通知。

## 從原始碼建置的環境需求

- **作業系統：** macOS、Windows 或 Linux
- [`go.mod`](../go.mod) 中宣告的 [Go](https://go.dev/) 版本
- [Bun](https://bun.sh/)
- [MyGo](https://github.com/egoist/mygo) 所需的原生建置環境（macOS 需 Xcode Command Line Tools；Windows 需 WebView2 執行階段；Linux 需 GTK 3 與 WebKitGTK 開發標頭檔；非 Windows 環境打包 Windows 安裝程式時需 NSIS `makensis`）

## 本地開發

安裝相依套件：

```bash
bun install
go mod download
```

啟動支援 Vite 熱重載的原生應用程式：

```bash
bun run dev
```

前端開發伺服器預設執行於 `http://localhost:5173`。若只需啟動前端：

```bash
bun run dev:web
```

在沒有 MyGo 原生外殼的情況下執行前端，原生方法與事件將無法使用。

### 常用指令

| 任務 | 指令 |
|---|---|
| 啟動原生應用與 Vite HMR | `bun run dev` |
| 僅啟動前端開發伺服器 | `bun run dev:web` |
| TypeScript 型別檢查 | `bun run typecheck` |
| 前端正式建置 | `bun run build:web` |
| 重新產生 Go→TypeScript 綁定 | `GOFLAGS=-buildvcs=false bun run generate` |
| 後端測試 | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Go 編譯檢查 | `go build -buildvcs=false ./...` |
| 建置目前平台安裝包 | `bun run build` |
| 建置 macOS 通用 `.dmg` | `bun run build:mac` |
| 建置 Windows `amd64` 安裝包 | `bun run build:win` |
| 建置 Linux `amd64` 安裝包 | `bun run build:linux` |

`mygo build` 的建置輸出會寫入 `build/` 目錄。

## CI/CD 與自動發佈

- **持續整合（[`.github/workflows/ci.yml`](../.github/workflows/ci.yml)）**：於推送至 `main` 或建立 Pull Request 時自動執行。`verify` 作業會執行前端建置與型別檢查、Go 單元測試、`src/mygo.ts` 綁定同步驗證，以及 `darwin`、`windows`、`linux`（`amd64` 與 `arm64`）全目標交叉編譯；接著 `build` 矩陣在 `macos-latest`（`darwin/universal`）、`windows-latest`（`windows/amd64,windows/arm64`）與 `ubuntu-latest`（`linux/amd64,linux/arm64`）產生各平台封裝並上傳為 Artifact。
- **自動發佈（[`.github/workflows/release.yml`](../.github/workflows/release.yml)）**：推送 `v*` 版本標籤（例如 `git tag v0.2.0 && git push origin v0.2.0`）或手動觸發 `workflow_dispatch` 時執行。自動封裝帶版號的 macOS `.dmg`、Windows NSIS `.exe` 與可攜版 `.zip`、Linux `.deb` / `.rpm` / `.tar.gz`，產生 `SHA256SUMS.txt` 並自動建立 GitHub Release。

## 系統架構

```text
main.go / tray.go / thumb.go  MyGo 生命週期、原生橋接、系統匣/通知與縮圖 API
window_windows.go / _other.go 跨平台無邊框/標題列視窗設定
internal/model                Go 與前端共用的請求/回應/事件契約
internal/config               持久化設定與受保護路徑比對器
internal/scanner              並行唯讀掃描、快取體檢、智慧體檢、磁碟卷列舉與雜湊計算
internal/analyzer             清理評分、報告產生與智慧體檢編排
internal/cleaner              清理預覽驗證與注入式系統垃圾桶配接器
internal/organizer            預演計畫、執行整理、衝突重新命名與持久化復原
internal/watcher              解耦的背景資料夾監聽引擎與穩定性探測
src/App.tsx                   根層工作流與狀態編排
src/hooks                     掃描、清理、整理、監聽與提示狀態 hooks
src/components                首頁、工作區、清理/整理清單、底列與設定視圖元件
src/i18n                      嚴格文案契約與八種完整在地化翻譯
src/index.css                 淺色/深色主題權杖、響應式版面與共用元件樣式
src/mygo.ts                   自動產生的原生綁定檔案（切勿手動編輯）
```

### 自動產生綁定

切勿手動編輯 `src/mygo.ts`。每當修改匯出的 `Sift` 綁定方法、事件宣告/型別或 `internal/model/types.go` 的共用模型時，請重新產生：

```bash
GOFLAGS=-buildvcs=false bun run generate
```

請將重新產生的綁定更新與 Go 原始碼變更一併提交，並同時執行前後端檢查。

## 設定與本地資料

Sift 將設定與復原資料儲存在 MyGo 的使用者資料目錄（macOS 回退路徑為 `~/Library/Application Support/Sift`）：

- `config.json` — 語言、主題、白名單、分析門檻與背景監聽規則。
- `organize_history.json` — 近期手動整理批次記錄（最多 20 筆），供復原使用。
- `auto_organize_history.json` — 近期背景自動整理移動記錄（最多 100 筆），供單筆復原使用。

自動產生的建置輸出位於 `dist/`、`build/` 與 `.mygo/`，這些目錄不屬於原始碼。

## 驗證檢查

進行跨層變更後，請執行完整檢查：

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

若變更了原生介面，請先執行綁定重新產生。涉及 UI 變更時，也請在實際原生視窗的 `400 px` 最小寬度、寬螢幕斷點（`780 px` / `900 px`）、淺色/深色主題與鍵盤導覽下進行驗證。

## 參與貢獻

修改程式碼前請先閱讀 [`AGENTS.md`](../AGENTS.md)，其中規範了本儲存庫的安全不變量、產生碼守則、在地化需求、主題限制與驗證矩陣。
