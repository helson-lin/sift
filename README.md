<p align="center">
  <img src="resources/icon.png" width="128" height="128" alt="Sift app icon">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  A compact, native macOS utility for understanding, cleaning, and organizing folders without permanently deleting user files.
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

Sift combines a Go filesystem engine with a React interface inside a native [MyGo](https://github.com/egoist/mygo) window. It scans locally, explains what occupies space, recommends conservative cleanup candidates, and previews every mutating operation before it runs.

## Features

- **Folder overview** — file and directory counts, total size, type breakdown, direct-child size breakdown, and a dormancy heatmap.
- **Conservative cleanup recommendations** — installers, stale files, screenshots, temporary files, empty folders, and build artifacts are scored as either `safe` or `review`.
- **Duplicate detection** — size grouping, sampled hashing, and full SHA-256 verification identify identical files while avoiding unnecessary reads.
- **Large-file discovery** — surfaces the largest unprotected files in the selected folder.
- **macOS cache scan** — inspects curated user caches, logs, and developer build/package caches while excluding Apple-critical locations.
- **Trash-only cleanup** — selected items are previewed and moved through the macOS Trash API, never permanently deleted.
- **Folder organization** — previews organization by type, date, or a hybrid strategy; supports per-file exclusions, collision-safe renaming, and undo.
- **Native conveniences** — drag and drop, native folder pickers, Finder reveal, Quick Look, live progress, and cancellation.
- **Personalization** — system/light/dark themes, configurable analysis thresholds, hidden-file control, and a persistent whitelist.
- **Eight locales** — English, Simplified Chinese, Traditional Chinese, Japanese, Korean, German, French, and Spanish, plus automatic system-language detection.

## Safety Model

Sift handles real user files, so safety is part of the architecture rather than a confirmation dialog added at the end.

1. **Scanning is read-only.** Folder scans and the built-in cache scan never modify filesystem content.
2. **Automatic selection is conservative.** Only candidates classified as `safe` are selected automatically. `review` items always require an explicit choice.
3. **Protected paths are filtered centrally.** System locations, credential directories, the user home root, and user-whitelisted paths are excluded from recommendations and mutations.
4. **Cleanup uses Trash.** Production cleanup calls `mygo.Shell.TrashItem`; it does not call permanent deletion APIs.
5. **Protection is checked twice.** Cleanup and organization validate paths during preview and again immediately before mutation.
6. **Organization is reversible.** Sift generates a dry-run plan, avoids overwrites, records successful moves, and persists recent undo history.
7. **Symlinks are not traversed.** Scans and organization avoid linked-directory traversal and related escape paths.

All analysis is performed by the local application. This repository contains no remote analysis service or account system.

## How It Works

### 1. Select and scan

Drop a folder onto the window, choose one with the native picker, use a quick shortcut such as Downloads or Desktop, or start the curated macOS cache scan. Sift streams progress while collecting file metadata, directory sizes, classifications, and duplicate evidence.

### 2. Review and clean

Filter recommendations, inspect large files and duplicate groups, use Quick Look when needed, and choose specific paths. The review drawer shows the backend-validated cleanup preview, including blocked items, before anything moves to Trash.

### 3. Organize and undo

Switch to Organize, choose `by_type`, `by_date`, or `hybrid`, and review the generated destination tree. Uncheck anything that should stay in place, apply the plan, and use the persisted undo action if the result is not right.

## Requirements

- macOS
- [Go](https://go.dev/) version declared in [`go.mod`](go.mod)
- [Bun](https://bun.sh/)
- The native macOS development prerequisites required by MyGo

Sift is intentionally macOS-focused. The repository contains MyGo-generated iOS and Android development scripts, but Finder, Quick Look, Trash, cache discovery, and path rules are macOS-specific and those mobile targets are not supported product surfaces.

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
| Native application build | `bun run build` |

`bun run build` invokes `mygo build`; configured output is written under `build/`. Packaging details depend on the installed MyGo CLI and target platform.

## Architecture

```text
main.go / thumb.go          MyGo lifecycle, native bridge, events, dialogs, thumbnail API
internal/model              Shared Go request/response/event contracts
internal/config             Persisted settings and protected-path matching
internal/scanner            Concurrent read-only scan, cache scan, hashing, classification
internal/analyzer           Cleanup scoring and report construction
internal/cleaner            Preview validation and injected macOS Trash operation
internal/organizer          Dry-run plans, apply, collision handling, persisted undo
src/App.tsx                 Frontend workflow and state orchestration
src/components              Scan, cleanup, organization, footer, and settings views
src/i18n                    Strict message contract and eight complete locales
src/index.css               Light/dark tokens and shared control primitives
src/mygo.ts                 Generated native bindings
```

The primary scan path is:

```text
React UI → generated MyGo binding → Sift service → scanner → analyzer → ScanReport
```

Cleanup and organization use separate preview/apply interfaces so execution can revalidate current filesystem and protection state.

### Generated Bindings

Do not edit `src/mygo.ts` manually. Regenerate it whenever an exported bound `Sift` method, event declaration/type, or shared model in `internal/model/types.go` changes:

```bash
GOFLAGS=-buildvcs=false bun run generate
```

Commit the generated binding update with the Go source change, then run both the backend and frontend checks.

## Configuration and Local Data

Sift stores data under MyGo's user-data directory, falling back to:

```text
~/Library/Application Support/Sift
```

The directory contains:

- `config.json` — language, theme, whitelist, and analysis rules.
- `organize_history.json` — recent successful organization batches used for undo.

Generated build output lives in `dist/`, `build/`, and `.mygo/`; these directories are not source.

## Verification

For a full cross-layer change:

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

Run binding generation first when the native interface changed. UI changes should also be exercised in the actual native window at its 400 px minimum width, in light and dark themes, with keyboard navigation where relevant.

The repository currently has no frontend test runner. Backend automation consists of an integration test covering ordinary scan/analyze behavior, protection, duplicates, mocked Trash, organization, and undo; native window wiring, cache targets, events, cancellation, thumbnails, and visual behavior require focused verification.

## Contributing

Read [`AGENTS.md`](AGENTS.md) before making changes. It defines the repository's safety invariants, generated-code rules, localization requirements, theme constraints, and change-specific verification matrix.