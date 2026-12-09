<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Sift アプリアイコン">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  macOS・Windows・Linux 対応のコンパクトなネイティブユーティリティ。ユーザーファイルを永久削除することなく、フォルダの可視化・クリーンアップ・整理を行えます。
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
  <a href="README.zh-TW.md">繁體中文</a> ·
  <strong>日本語</strong> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.es.md">Español</a>
</p>

Sift はネイティブの [MyGo](https://github.com/egoist/mygo) ウィンドウ上で Go 製ファイルシステムエンジンと React UI を統合しています。すべてのスキャンをローカルで実行し、容量の内訳を可視化し、安全なクリーンアップ候補を提案し、バックグラウンド自動整理や変更前のプレビュー確認を提供します。

<p align="center">
  <img src="assets/demo.gif" width="420" alt="Sift デモ">
</p>

## ダウンロードとインストール

**macOS**・**Windows**・**Linux** 向けのビルド済みパッケージは [GitHub Releases](https://github.com/helson-lin/sift/releases) で自動公開されます。

| プラットフォーム | アーキテクチャ | パッケージ形式 |
|---|---|---|
| **macOS** | Universal (`arm64` + `amd64`) | `sift-<version>.dmg` |
| **Windows** | `amd64`, `arm64` | `sift-setup-<version>-<arch>.exe`（NSIS インストーラ）、`sift-<version>-windows-<arch>-portable.zip`（ポータブル版） |
| **Linux** | `amd64`, `arm64` | `.deb`、`.rpm`、`.tar.gz`（`install.sh` 同梱） |

> **Linux ランタイム補足:** `.deb` / `.rpm` パッケージは GTK および WebKitGTK の依存関係を自動宣言します。`.tar.gz` を展開して直接起動する場合は、システムに GTK 3 と WebKitGTK（`webkit2gtk-4.1`）がインストールされていることを確認してください。

## 主な機能

- **ディスクファースト画面＆スマートチェック** — マウント済みボリューム容量カード、ワンクリックのスマートチェック（厳選キャッシュ＋よく使うユーザーフォルダ）、ホームディレクトリスキャン（`~`）、クイックショートカット、履歴を表示します。
- **フォルダ概要＆休眠ヒートマップ** — ファイル・ディレクトリ数、合計サイズ、種別内訳、直下フォルダ容量、6か月／1年の休眠ヒートマップを表示します。
- **慎重なクリーンアップ提案** — インストーラ、古いファイル、スクリーンショット、一時ファイル、空フォルダ、ビルド成果物を `safe` と `review` に分類します。
- **重複ファイル検出** — サイズごとのグループ化、サンプリングハッシュ、完全な SHA-256 検証により不要な読み込みを抑えつつ同一ファイルを特定します。
- **大容量ファイル検出** — 選択範囲内で保護されていない最大サイズのファイルを一覧表示します。
- **プラットフォーム別クイッククリーン** — macOS では重要なシステム領域を除外したユーザー・開発者キャッシュスキャン、Windows では C ドライブクイッククリーンを提供します。
- **ゴミ箱専用の安全な削除** — 選択項目をバックエンドで検証・プレビューしたうえで OS のゴミ箱 API へ移動し、永久削除は行いません。
- **フォルダ整理と取り消し** — 種別（`by_type`）・日付（`by_date`）・ハイブリッド（`hybrid`）でのプレビュー整理、サブフォルダ対象化、個別除外、衝突回避リネーム、永続的な取り消しに対応します。
- **バックグラウンド自動整理＆トレイ常駐** — フォルダ単位のオプトイン監視（`auto`／`notify` モード）、一時ダウンロード除外、書き込み安定性チェック、メニューバー／システムトレイ操作、デスクトップ通知、項目別の取り消し履歴を備えます。
- **レスポンシブなワイド画面対応** — `400 px` のコンパクトウィンドウから、`≥ 780 px` の右ドック設定ドロワー、2ペイン構成のワイドレイアウトまで自然にスケールします。
- **8言語とテーマ** — 英語・簡体字中国語・繁体字中国語・日本語・韓国語・ドイツ語・フランス語・スペイン語、システム／ライト／ダークテーマ、永続ホワイトリストに対応します。

## セーフティモデル

Sift は実際のユーザーファイルを扱うため、確認ダイアログの追加ではなく設計そのものに安全性を組み込んでいます。

1. **スキャンは完全に読み取り専用。** フォルダスキャン、スマートチェック、キャッシュスキャンはファイルシステムを一切変更しません。
2. **自動選択は慎重。** `safe` と判定された候補のみが自動選択され、`review` 項目は常に明示的な選択が必要です。
3. **保護パスの一元フィルタリング。** システムディレクトリ、認証情報ディレクトリ、ユーザーホームルート、ホワイトリスト登録パスを推奨・変更対象から除外します。
4. **削除は OS のゴミ箱のみを使用。** 本番のクリーンアップは `mygo.Shell.TrashItem` を呼び出し、永久削除 API は使用しません。
5. **二重の保護チェック。** クリーンアップ・手動整理・バックグラウンド自動整理はいずれもプレビュー時と実行直前に保護ルールを再検証します。
6. **整理は取り消し可能。** 手動バッチと自動整理は既存ファイルの上書きを防ぎ、移動記録を個別の取り消し履歴に保存します。
7. **シンボリックリンクを辿らない。** スキャンおよび整理ではシンボリックリンクの追跡や外部パスへの逸脱を防止します。

すべての解析はローカルで完結し、外部の解析サービスやアカウント機能は含みません。

## 使い方

### 1. 選択してスキャン

ホームのディスクカードから起動するか、**スマートチェック**を実行、またはウィンドウへフォルダをドロップ／ヘッダーメニューから選択します。ファイルメタデータ・ディレクトリ容量・分類・重複根拠をストリーミング収集します。

### 2. 確認してクリーンアップ

提案をフィルタリングし、大容量ファイルや重複グループを確認（macOS では `Space` でクイックルック可能）して対象を調整します。確認ドロワーにはバックエンド検証済みのプレビュー（保護によりブロックされた項目を含む）が表示されます。

### 3. 整理・監視・取り消し

**整理**に切り替えて `by_type`、`by_date`、`hybrid` を選び、生成されたツリーを確認してから適用します。ダウンロードなどのフォルダには**設定 → バックグラウンド自動整理**で監視ルールを追加し、書き込み完了後の新規ファイルを自動整理できます。

## ソースからのビルド要件

- **OS:** macOS、Windows、または Linux
- [`go.mod`](../go.mod) に記載された [Go](https://go.dev/) バージョン
- [Bun](https://bun.sh/)
- [MyGo](https://github.com/egoist/mygo) に必要な各プラットフォームの前提環境（macOS: Xcode Command Line Tools、Windows: WebView2 ランタイム、Linux: GTK 3 および WebKitGTK 開発用ヘッダ、非 Windows 上で Windows インストーラを作成する場合は NSIS `makensis`）

## 開発

依存関係をインストール：

```bash
bun install
go mod download
```

Vite のホットリロード付きでネイティブアプリを起動：

```bash
bun run dev
```

フロントエンド開発サーバーは `http://localhost:5173` で起動します。フロントエンドのみ起動する場合：

```bash
bun run dev:web
```

MyGo シェルなしでフロントエンドのみを実行した場合、ネイティブメソッドとイベントは利用できません。

### よく使うコマンド

| 用途 | コマンド |
|---|---|
| Vite HMR 付きネイティブアプリ起動 | `bun run dev` |
| フロントエンド単体起動 | `bun run dev:web` |
| TypeScript 型チェック | `bun run typecheck` |
| フロントエンド本番ビルド | `bun run build:web` |
| Go→TypeScript バインディング再生成 | `GOFLAGS=-buildvcs=false bun run generate` |
| バックエンドテスト | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Go コンパイルチェック | `go build -buildvcs=false ./...` |
| 現在の環境向けにビルド | `bun run build` |
| macOS Universal `.dmg` ビルド | `bun run build:mac` |
| Windows `amd64` パッケージビルド | `bun run build:win` |
| Linux `amd64` パッケージビルド | `bun run build:linux` |

`mygo build` の出力先は `build/` ディレクトリです。

## CI/CD とリリース

- **CI（[`.github/workflows/ci.yml`](../.github/workflows/ci.yml)）**：`main` ブランチへのプッシュおよび Pull Request で実行されます。`verify` ジョブでフロントエンドビルド、Go テスト、`src/mygo.ts` の同期検証、`darwin` / `windows` / `linux`（`amd64` & `arm64`）へのクロスコンパイルを実施し、続いて `build` マトリクスで `macos-latest`（`darwin/universal`）、`windows-latest`（`windows/amd64,windows/arm64`）、`ubuntu-latest`（`linux/amd64,linux/arm64`）のネイティブパッケージを作成して Artifact に保存します。
- **自動リリース（[`.github/workflows/release.yml`](../.github/workflows/release.yml)）**：`v*` タグのプッシュ（例：`git tag v0.2.0 && git push origin v0.2.0`）または `workflow_dispatch` で起動します。バージョン付き macOS `.dmg`、Windows NSIS `.exe` ＋ ポータブル `.zip`、Linux `.deb` / `.rpm` / `.tar.gz` と `SHA256SUMS.txt` を生成し、GitHub Releases へ公開します。

## アーキテクチャ

```text
main.go / tray.go / thumb.go  MyGo ライフサイクル、ネイティブブリッジ、トレイ／通知、サムネイル API
window_windows.go / _other.go OS 別フレームレス／タイトルバー設定
internal/model                Go とフロントエンド間の共有型・イベント定義
internal/config               永続設定と保護パス判定
internal/scanner              並列読み取り専用スキャン、キャッシュ、スマートチェック、ボリューム列挙、ハッシュ
internal/analyzer             クリーンアップ評価、レポート生成、スマートチェック制御
internal/cleaner              プレビュー検証と OS ゴミ箱移動アダプタ
internal/organizer            ドライラン計画、適用、重複回避リネーム、永続取り消し
internal/watcher              UI 非依存のバックグラウンド監視エンジンと安定性プローブ
src/App.tsx                   ルートワークフローと状態管理
src/hooks                     スキャン・クリーン・整理・監視・トースト用フック
src/components                オンボーディング、ワークスペース、一覧、フッター、設定 UI
src/i18n                      厳密なメッセージ型と 8 言語の完全翻訳
src/index.css                 ライト／ダークトークン、レスポンシブレイアウト、共通スタイル
src/mygo.ts                   自動生成ネイティブバインディング（手動編集禁止）
```

### 自動生成バインディング

`src/mygo.ts` は手動で編集しないでください。公開 `Sift` メソッド、イベント定義、または `internal/model/types.go` の共有モデルを変更した場合は以下を実行して再生成してください。

```bash
GOFLAGS=-buildvcs=false bun run generate
```

再生成したバインディングを Go ソースの変更と一緒にコミットし、バックエンド・フロントエンド両方のチェックを実行してください。

## 設定とローカルデータ

設定と取り消し履歴は MyGo のユーザーデータディレクトリ（macOS では `~/Library/Application Support/Sift` にフォールバック）に保存されます。

- `config.json` — 言語、テーマ、ホワイトリスト、解析しきい値、監視ルール。
- `organize_history.json` — 手動整理の取り消し用バッチ履歴（最大 20 件）。
- `auto_organize_history.json` — バックグラウンド自動整理の個別取り消し履歴（最大 100 件）。

`dist/`、`build/`、`.mygo/` はビルド生成物でありソースコードではありません。

## 検証

レイヤーを跨ぐ変更を行った後は以下を実行してください。

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

ネイティブインターフェースを変更した場合は先にバインディングを再生成してください。UI 変更時は実際のネイティブウィンドウで最小幅 `400 px`・ワイドブレークポイント（`780 px` / `900 px`）・ライト／ダークテーマ・キーボード操作を確認してください。

## コントリビュート

変更を加える前に [`AGENTS.md`](../AGENTS.md) を参照してください。安全性不変条件、生成コードルール、ローカライズ要件、テーマ制約、検証基準が記載されています。
