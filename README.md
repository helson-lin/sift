<p align="center">
  <img src="resources/icon.png" width="128" height="128" alt="Sift app icon">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  A compact, native desktop utility for macOS, Windows, and Linux to understand, clean, and organize folders without permanently deleting user files.
</p>

<p align="center">
  <a href="https://github.com/helson-lin/sift/actions/workflows/ci.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/helson-lin/sift/actions/workflows/release.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/release.yml/badge.svg" alt="Release"></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="Platforms: macOS, Windows, Linux">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License"></a>
</p>

<p align="center">
  <strong>English</strong> ·
  <a href="docs/README.zh-CN.md">简体中文</a> ·
  <a href="docs/README.zh-TW.md">繁體中文</a> ·
  <a href="docs/README.ja.md">日本語</a> ·
  <a href="docs/README.ko.md">한국어</a> ·
  <a href="docs/README.de.md">Deutsch</a> ·
  <a href="docs/README.fr.md">Français</a> ·
  <a href="docs/README.es.md">Español</a>
</p>

Sift combines a Go filesystem engine with a React interface inside a native [MyGo](https://github.com/egoist/mygo) window. It scans locally, explains what occupies space, recommends conservative cleanup candidates, optionally watches folders for background auto-organization, and previews every mutating operation before it runs.

<p align="center">
  <img src="docs/assets/demo.gif" width="420" alt="Sift demo">
</p>

## Download & Installation

Prebuilt packages for **macOS**, **Windows**, and **Linux** are published automatically on [GitHub Releases](https://github.com/helson-lin/sift/releases):

| Platform | Architectures | Packages |
|---|---|---|
| **macOS** | Universal (`arm64` + `amd64`) | `sift-<version>.dmg` |
| **Windows** | `amd64`, `arm64` | `sift-setup-<version>-<arch>.exe` (NSIS installer), `sift-<version>-windows-<arch>-portable.zip` |
| **Linux** | `amd64`, `arm64` | `.deb`, `.rpm`, `.tar.gz` (with `install.sh`) |

> **Linux runtime note:** `.deb` and `.rpm` packages declare GTK and WebKitGTK dependencies automatically. If running from the `.tar.gz` archive, ensure GTK 3 and WebKitGTK (`webkit2gtk-4.1`) are installed on your system.

## Features

- **Disk-first Home & Smart Checkup** — displays mounted volume capacity cards, one-click Smart Checkup (curated caches + high-frequency user folders), Deep Scan (`~`), quick shortcuts, and recent folders.
- **Folder overview & dormancy heatmap** — file and directory counts, total size, type breakdown, direct-child size breakdown, and an interactive 6-month / 1-year dormancy heatmap.
- **Conservative cleanup recommendations** — installers, stale files, screenshots, temporary files, empty folders, and build artifacts are scored as either `safe` or `review`.
- **Duplicate detection** — size grouping, sampled hashing, and full SHA-256 verification identify identical files while avoiding unnecessary reads.
- **Large-file discovery** — surfaces the largest unprotected files in the selected scope.
- **Platform quick clean** — curated user/developer cache scan on macOS (excluding Apple-critical paths) and C-drive Quick Clean on Windows.
- **Trash-only cleanup** — selected items are previewed and moved through the native OS Trash / Recycle Bin API, never permanently deleted.
- **Folder organization & undo** — previews organization by type, date, or hybrid strategy; supports directory inclusion, per-file exclusions, collision-safe renaming, and persisted undo.
- **Background auto-organize & tray** — opt-in per-folder watcher with `auto` or `notify` mode, temporary-download filtering, file stability probing, menu bar / system tray controls, desktop notifications, and dedicated per-item undo history.
- **Responsive native window** — scales cleanly from a compact `400 px` window up to a widescreen two-column workspace with a right-docked settings drawer (`≥ 780 px`).
- **Eight locales & themes** — English, Simplified Chinese, Traditional Chinese, Japanese, Korean, German, French, and Spanish, plus system/light/dark themes and a persistent whitelist.

## Safety Model

Sift handles real user files, so safety is part of the architecture rather than a confirmation dialog added at the end.

1. **Scanning is read-only.** Folder scans, Smart Checkup, and cache scans never modify filesystem content.
2. **Automatic selection is conservative.** Only candidates classified as `safe` are selected automatically. `review` items always require an explicit choice.
3. **Protected paths are filtered centrally.** System locations, credential directories, the user home root, and user-whitelisted paths are excluded from recommendations and mutations.
4. **Cleanup uses OS Trash.** Production cleanup calls `mygo.Shell.TrashItem`; it does not call permanent deletion APIs.
5. **Protection is checked twice.** Cleanup, manual organization, and background auto-organize validate paths during preview/planning and again immediately before mutation.
6. **Organization is reversible.** Manual batches and background auto-organize moves avoid overwrites, record successful moves, and persist separate undo histories.
7. **Symlinks are not traversed.** Scans and organization avoid linked-directory traversal and related escape paths.

All analysis runs locally. This repository contains no remote analysis service or account system.

## How It Works

### 1. Select and scan

Launch from a mounted disk card, run **Smart Checkup**, drop a folder onto the window, or pick a folder from the header menu. Sift streams progress while collecting file metadata, directory sizes, classifications, and duplicate evidence.

### 2. Review and clean

Filter recommendations, inspect large files and duplicate groups, use `Space` Quick Look on macOS when needed, and refine your selection. The review drawer displays the backend-validated cleanup preview, including blocked items, before anything moves to Trash.

### 3. Organize, watch, and undo

Switch to **Organize**, choose `by_type`, `by_date`, or `hybrid`, and review the generated destination tree before applying. For ongoing folders like Downloads, add opt-in rules under **Settings → Background Auto-Organize** to move or notify on newly arriving files after they finish writing.

## Requirements (Building from Source)

- **OS:** macOS, Windows, or Linux
- [Go](https://go.dev/) version declared in [`go.mod`](go.mod)
- [Bun](https://bun.sh/)
- Platform prerequisites required by [MyGo](https://github.com/egoist/mygo) (Xcode Command Line Tools on macOS; WebView2 runtime on Windows; GTK 3 + WebKitGTK development headers on Linux; optional NSIS `makensis` if building Windows installers off-Windows)

## Development

Install dependencies:

```bash
bun install
go mod download
```

Start the native app with Vite hot reload:

```bash
bun run dev
```

The frontend development server uses `http://localhost:5173`. To run only that server:

```bash
bun run dev:web
```

Native methods and events are unavailable when the frontend runs without the MyGo shell.

### Common Commands

| Task | Command |
|---|---|
| Native app with Vite HMR | `bun run dev` |
| Standalone frontend | `bun run dev:web` |
| TypeScript typecheck | `bun run typecheck` |
| Frontend production build | `bun run build:web` |
| Regenerate Go→TypeScript bindings | `GOFLAGS=-buildvcs=false bun run generate` |
| Backend tests | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Go compile check | `go build -buildvcs=false ./...` |
| Build for current platform | `bun run build` |
| Build macOS Universal `.dmg` | `bun run build:mac` |
| Build Windows `amd64` packages | `bun run build:win` |
| Build Linux `amd64` packages | `bun run build:linux` |

`mygo build` writes platform packages under `build/`.

## CI/CD & Releases

- **Continuous Integration ([`.github/workflows/ci.yml`](.github/workflows/ci.yml))**: Runs on pushes and pull requests to `main`. The `verify` job checks `bun run build:web`, Go tests, MyGo binding freshness (`src/mygo.ts`), and Go cross-compilation across `darwin`, `windows`, and `linux` (`amd64` & `arm64`). The `build` matrix then produces native packages on `macos-latest` (`darwin/universal`), `windows-latest` (`windows/amd64,windows/arm64`), and `ubuntu-latest` (`linux/amd64,linux/arm64`) and uploads them as workflow artifacts.
- **Automated Releases ([`.github/workflows/release.yml`](.github/workflows/release.yml))**: Triggered by pushing a version tag (`v*`, e.g., `git tag v0.2.0 && git push origin v0.2.0`) or manually via `workflow_dispatch`. It builds versioned macOS `.dmg`, Windows NSIS `.exe` + portable `.zip`, and Linux `.deb` / `.rpm` / `.tar.gz` assets, generates `SHA256SUMS.txt`, and publishes them to GitHub Releases.

## Architecture

```text
main.go / tray.go / thumb.go  MyGo lifecycle, native bridge, tray/notifications, thumbnails
window_windows.go / _other.go Platform-specific frameless / titlebar window setup
internal/model                Shared Go request/response/event contracts
internal/config               Persisted settings and protected-path matching
internal/scanner              Concurrent read-only scan, caches, Smart Checkup, volumes, hashing
internal/analyzer             Cleanup scoring, report construction, Smart Checkup orchestrator
internal/cleaner              Preview validation and injected OS Trash operation
internal/organizer            Dry-run plans, apply, collision handling, persisted undo
internal/watcher              Decoupled background folder watch engine and stability probing
src/App.tsx                   Root workflow and state orchestration
src/hooks                     Scan, cleanup, organize, watch, and toast state hooks
src/components                Onboarding, workspace, clean/organize, footer, and settings views
src/i18n                      Strict message contract and eight complete locales
src/index.css                 Light/dark tokens, responsive layout, and shared primitives
src/mygo.ts                   Generated native bindings (never edit manually)
```

### Generated Bindings

Do not edit `src/mygo.ts` manually. Regenerate it whenever an exported bound `Sift` method, event declaration/type, or shared model in `internal/model/types.go` changes:

```bash
GOFLAGS=-buildvcs=false bun run generate
```

Commit the generated binding update with the Go source change, then run both backend and frontend checks.

## Configuration and Local Data

Sift stores configuration and undo state under MyGo's user-data directory (falling back to `~/Library/Application Support/Sift` on macOS):

- `config.json` — language, theme, whitelist, analysis thresholds, and watch rules.
- `organize_history.json` — recent manual organization batches (up to 20) for undo.
- `auto_organize_history.json` — recent background auto-organize moves (up to 100) for per-item undo.

Generated build output lives in `dist/`, `build/`, and `.mygo/`; these directories are not source.

## Verification

For a full cross-layer change:

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

Run binding generation first when the native interface changed. UI changes should also be verified in the actual native window across the `400 px` minimum width and widescreen breakpoints (`780 px` / `900 px`), in light and dark themes, and with keyboard navigation.

## Contributing

Read [`AGENTS.md`](AGENTS.md) before making changes. It defines the repository's safety invariants, generated-code rules, localization requirements, theme constraints, and verification matrix.
