<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Sift 應用程式圖示">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  一款精巧原生的 macOS 工具，用於檢視、清理與整理資料夾，且絕不永久刪除使用者檔案。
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

Sift 在原生的 [MyGo](https://github.com/egoist/mygo) 視窗中結合了 Go 檔案系統引擎與 React 介面。所有掃描皆於本機完成，清楚呈現空間佔用、保守推薦可清理項目，並在執行任何變更前提供完整預覽。

## 功能特色

- **資料夾概覽** — 檔案與資料夾數量、總容量、類型分佈、直接子項目空間佔比，以及沉睡熱力圖。
- **保守的清理建議** — 針對安裝檔、陳舊檔案、截圖、暫存檔、空資料夾與建置產物進行評分，清楚區分為 `safe`（可清理）或 `review`（待確認）。
- **重複檔案偵測** — 透過容量分組、抽樣雜湊與完整 SHA-256 驗證找出完全相同的檔案，同時避免多餘磁碟讀取。
- **大檔案探索** — 列出選定資料夾中體積最大的未受保護檔案。
- **macOS 快取體檢** — 掃描精選的使用者快取、記錄檔與開發建置／套件快取，同時嚴格排除 Apple 關鍵系統位置。
- **僅移至垃圾桶** — 所選項目皆會先預覽核對，再透過 macOS 垃圾桶 API 移入，絕不永久刪除。
- **資料夾整理** — 支援依類型（`by_type`）、依年月（`by_date`）或混合策略（`hybrid`）預覽整理；支援單一檔案排除、衝突安全重新命名與復原。
- **原生便利體驗** — 拖放資料夾、原生資料夾選擇器、在 Finder 中顯示、快速預覽（Quick Look）、即時進度與隨時取消。
- **個人化設定** — 系統／淺色／深色外觀、可調式分析門檻、隱藏檔案開關與持久化保護清單。
- **八種語系** — 英文、簡體中文、繁體中文、日文、韓文、德文、法文與西班牙文，並支援自動偵測系統語言。

## 安全模型

Sift 處理的是真實的使用者檔案，因此安全性內建於架構設計之中，而非事後補上的確認對話框。

1. **掃描嚴格唯讀。** 資料夾掃描與內建快取體檢絕不更動檔案系統內容。
2. **自動選取維持保守。** 僅有分類為 `safe` 的候選項目會被自動選取，`review` 項目一律需由使用者明確決定。
3. **受保護路徑集中過濾。** 系統目錄、憑證目錄、使用者主目錄根路徑與使用者白名單路徑皆會排除於建議與異動之外。
4. **清理僅使用垃圾桶。** 正式環境清理呼叫 `mygo.Shell.TrashItem`，絕不呼叫永久刪除 API。
5. **雙重保護檢查。** 清理與整理會在預覽階段驗證路徑，並在實際執行異動前再次獨立驗證。
6. **整理完全可復原。** Sift 會先產生預覽計畫、避免覆寫現有檔案、記錄每筆成功移動，並持久化近期復原紀錄。
7. **不追蹤符號連結。** 掃描與整理均不穿越符號連結，防止遍歷迴圈與相關路徑逸出。

所有分析皆於本機應用程式完成，本專案不含任何遠端分析服務或帳號系統。

## 使用流程

### 1. 選擇並掃描

將資料夾拖曳至視窗、透過原生選擇器挑選、點擊「下載項目」「桌面」等捷徑，或啟動精選的 macOS 快取體檢。Sift 會即時串流回報進度，並彙整檔案中繼資料、目錄大小、分類與重複檔案證據。

### 2. 核對並清理

篩選建議清單、檢視大檔案與重複群組、需要時按空白鍵開啟快速預覽，並勾選要處理的路徑。核對抽屜會顯示經後端驗證的清理預覽（包含受保護而攔截的項目），確認後才會丟進垃圾桶。

### 3. 整理與復原

切換至「整理」模式，選擇 `by_type`、`by_date` 或 `hybrid`，並檢視預產生的目標目錄樹。取消勾選想留在原處的檔案後套用計畫；若結果不符預期，可隨時透過持久化復原功能還原。

## 系統需求

- macOS
- [`go.mod`](../go.mod) 所宣告的 [Go](https://go.dev/) 版本
- [Bun](https://bun.sh/)
- MyGo 所需的原生 macOS 開發環境相依套件

Sift 專注於 macOS 平台。雖然專案內含 MyGo 產生的 iOS 與 Android 開發腳本，但 Finder、快速預覽、垃圾桶、快取偵測與路徑規則皆為 macOS 專屬，行動平台並非受支援的產品目標。

## 開發指南

安裝相依套件：

```bash
bun install
go mod download
```

啟動含 Vite 熱重載的原生應用程式：

```bash
bun run dev
```

前端開發伺服器執行於 `http://localhost:5173`。若僅需啟動前端伺服器：

```bash
bun run dev:web
```

前端在未透過 MyGo 原生殼執行時，無法呼叫原生方法與接收原生事件。

### 常用指令

| 工作 | 指令 |
|---|---|
| 含 Vite HMR 啟動原生應用程式 | `bun run dev` |
| 單獨啟動前端開發伺服器 | `bun run dev:web` |
| TypeScript 型別檢查 | `bun run typecheck` |
| 前端正式建置 | `bun run build:web` |
| 重新產生 Go→TypeScript 繫結 | `GOFLAGS=-buildvcs=false bun run generate` |
| 後端測試 | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Go 編譯檢查 | `go build -buildvcs=false ./...` |
| 原生應用程式建置 | `bun run build` |

`bun run build` 會呼叫 `mygo build`，輸出結果寫入 `build/` 目錄。實際封裝細節取決於本機安裝的 MyGo CLI 與目標平台。

## 系統架構

```text
main.go / thumb.go          MyGo 生命週期、原生橋接、事件、對話框與縮圖 API
internal/model              Go 與前端共用的請求／回應／事件契約
internal/config             持久化設定與受保護路徑比對器
internal/scanner            並行唯讀掃描、快取掃描、雜湊與分類
internal/analyzer           清理評分與報告建構
internal/cleaner            預覽驗證與注入式 macOS 垃圾桶轉接層
internal/organizer          預覽計畫、套用移動、衝突處理與持久化復原
src/App.tsx                 前端流程與狀態協調
src/components              掃描、清理、整理、底欄與設定介面元件
src/i18n                    嚴格訊息契約與八種完整語系翻譯
src/index.css               淺色／深色主題權杖與共用控制項樣式
src/mygo.ts                 自動產生的原生繫結檔
```

主要掃描資料流如下：

```text
React UI → 自動產生的 MyGo 繫結 → Sift 服務 → scanner → analyzer → ScanReport
```

清理與整理皆採用分離的預覽／套用介面，確保實際執行前可重新驗證最新檔案系統與保護狀態。

### 自動產生繫結檔

請勿手動修改 `src/mygo.ts`。凡是變更了導出的 `Sift` 繫結方法、事件宣告／型別或 `internal/model/types.go` 中的共用模型，皆須重新產生：

```bash
GOFLAGS=-buildvcs=false bun run generate
```

請將重新產生的繫結檔隨 Go 原始碼變更一併提交，並執行前後端檢查。

## 設定與本機資料

Sift 會將資料儲存在 MyGo 的使用者資料目錄，備援路徑為：

```text
~/Library/Application Support/Sift
```

目錄內容包含：

- `config.json` — 語言、外觀、白名單與分析規則設定。
- `organize_history.json` — 供復原使用的近期成功整理批次紀錄。

產生的建置輸出位於 `dist/`、`build/` 與 `.mygo/`，這些目錄不屬於原始碼。

## 驗證方式

跨層修改後請執行完整檢查：

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

若變更了原生介面，請先重新產生繫結。介面修改亦應在實際原生視窗的 400 px 最小寬度下，檢驗淺色與深色主題及鍵盤操作。

目前專案尚未設置前端測試執行器。後端自動化測試涵蓋一般掃描／分析、路徑保護、重複檔案、模擬垃圾桶、整理與復原的整合測試；原生視窗連線、快取掃描目標、事件、取消、縮圖與視覺表現仍需針對性驗證。

## 貢獻指南

開始修改前請先閱讀 [`AGENTS.md`](../AGENTS.md)，當中明訂了專案的安全不變量、自動產生程式碼規範、在地化要求、主題約束與各類變更的驗證矩陣。
