# Sift — Repository Agent Guide

This file is the operational contract for agents changing **Sift** (`com.jarin.me.sift`), a native macOS folder cleanup and organization utility. The native shell and backend use **MyGo** (`github.com/egoist/mygo`); the frontend uses **React 19, TypeScript, Tailwind CSS v4, and Vite 8**.

When source code and this guide disagree, inspect the implementation before editing and update this guide in the same change when the documented contract has intentionally changed. Product safety invariants below are not optional implementation details.

## 1. Product Boundaries and Priorities

Apply these priorities in order:

1. Protect user data. Scans are read-only; cleanup moves items to macOS Trash; organization is previewed and undoable.
2. Preserve system and user guardrails at both preview time and execution time.
3. Keep Go↔TypeScript contracts generated and synchronized.
4. Preserve accessibility, localization, and the compact native-window layout.
5. Optimize only after correctness; scanning large directory trees must remain cancellable and avoid avoidable allocation, sorting, and repeated I/O.

Do not change the product name, bundle identifier, app data location, or cleanup semantics without explicit approval.

## 2. Architecture and Ownership

```text
.
├── main.go                         # MyGo lifecycle, bound Sift methods, events, window, file-drop handling
├── tray.go                         # System tray / menu bar controller, MyGo watcher stream, desktop notifications
├── thumb.go                        # Bounded image thumbnail decoding and in-memory data-URI cache
├── mygo.config.ts                  # App identity, dev/build commands, generated binding destination
├── package.json                    # Bun frontend and MyGo scripts
├── internal/
│   ├── model/types.go              # Shared Go request/response/event contracts
│   ├── config/config.go            # Persisted config, normalization, protected-path matcher
│   ├── scanner/
│   │   ├── scanner.go              # Concurrent read-only walker, size/hash caches, duplicate detection
│   │   ├── caches.go               # Curated user cache/log/developer-cache scan
│   │   ├── smart_checkup.go        # Smart Checkup virtual path and high-frequency user folder list
│   │   ├── disks_darwin.go         # macOS volume enumeration via statfs
│   │   ├── disks_windows.go        # Windows drive enumeration via kernel32
│   │   ├── disks_other.go          # Fallback volume enumeration
│   │   ├── classify.go             # Bundles, build artifacts, type groups, localized destinations
│   │   ├── stat_darwin.go          # macOS file timestamps
│   │   └── stat_other.go           # Non-darwin compilation fallback
│   ├── analyzer/
│   │   ├── analyzer.go             # Scoring, safe/review classification, largest-file report
│   │   └── smart_checkup.go        # Unified Smart Checkup streaming orchestrator
│   ├── cleaner/cleaner.go          # Preview validation and cancellable Trash execution
│   ├── organizer/organizer.go      # Plan/apply flow, single-item watch organize, persisted undo history
│   ├── watcher/watcher.go          # Decoupled background folder watch engine, temp filtering, stability probe
│   └── engine_test.go              # End-to-end backend integration test
├── src/
│   ├── App.tsx                     # Root state and scan/cleanup/organize/watch/config orchestration
│   ├── index.css                   # Theme tokens and shared control primitives
│   ├── mygo.ts                     # GENERATED Go bindings; never edit directly
│   ├── i18n/
│   │   ├── types.ts                # Locale union and strict Messages interface
│   │   ├── index.ts                # Locale registry/detection and Intl date helpers
│   │   └── locales/*.ts            # Complete translations for all supported locales
│   ├── hooks/
│   │   └── useWatchWorkflow.ts     # Background watcher status, tray label sync, watch activity actions
│   ├── components/
│   │   ├── workspace/
│   │   │   └── WorkspaceHeader.tsx # Topbar with target selector popover (disks, Deep Scan (~), quick & recent folders)
│   │   └── settings/
│   │       └── WatchSettingsSection.tsx # Background auto-organize rules, tray prefs, activity log
│   └── utils/format.ts             # Locale-aware display and path formatting
└── resources/                      # App icon, tray icon, and design source assets
```

Generated/output directories such as `dist/`, `build/`, and `.mygo/` are not source. Do not edit or commit generated build artifacts unless the release workflow explicitly requires them.

### Runtime Data Flow

```mermaid
flowchart LR
    UI[React UI] -->|generated Sift methods| Bridge[main.go / MyGo]
    Bridge --> Config[config snapshot]
    Bridge --> Scanner[read-only scanner]
    Scanner --> Analyzer[report analyzer]
    Analyzer --> UI
    Bridge -->|preview + execute| Cleaner[guarded Trash adapter]
    Bridge -->|plan ID + apply| Organizer[organizer + undo history]
    Bridge -->|watch rules + activity| Watcher[decoupled watcher.Manager]
    Bridge -->|tray + notifications| Tray[tray.go / MyGo]
    Bridge -->|scanProgress / scanPartial / taskProgress / watchStatus / watchActivity| UI
```

Important interfaces:

- `main.go` is the native seam. It owns MyGo binding, single-instance lock, hide-to-tray lifecycle, operation cancellation, native dialogs, Finder/Quick Look actions, and event emission. Domain rules belong in `internal/`, not in handlers.
- `internal/watcher/watcher.go` is UI-agnostic and consumes `WatchFactory` + `organizer.Service`; `tray.go` adapts `mygo.WatchFiles`, `mygo.NewTray`, and `mygo.NewNotification`.
- `internal/model/types.go` is the shared contract. Any change can affect generated TypeScript and every frontend caller.
- `scanner.Scan` returns raw facts; `analyzer.BuildReport` applies cleanup heuristics. Keep filesystem discovery separate from policy scoring.
- Cleanup and manual organization have two-stage interfaces: preview/plan first, execution second. Execution must independently re-check protection because files and configuration can change after preview.
- Scan cancellation and task cancellation are separate. Starting a new scan cancels the previous scan; starting a Trash/organize task cancels the previous task. Preserve partial-result and progress behavior.
- Configuration and organizer history live under MyGo's user-data directory, with `~/Library/Application Support/Sift` as fallback. The directory contains normalized `config.json`, manual undo batches in `organize_history.json`, and background watch entries in `auto_organize_history.json`.

## 3. Non-Negotiable Safety Invariants

### Scanning and analysis

- `scanner.Scan` and `scanner.ScanSystemCaches` are read-only. Never create, rename, touch, trash, or delete content while scanning.
- Treat macOS bundles as atomic directories. Do not descend into them as ordinary folders.
- Folder scanning does not follow symbolic links and skips `.git`; cache scanning rejects symbolic-link targets. Preserve these rules to prevent traversal loops and linked-path escapes.
- Preserve context cancellation in directory walking, hashing, cleanup, and organization loops.
- `ScanSystemCaches` must remain a curated user-level scan and continue excluding Apple-critical caches. Do not broaden it into arbitrary system locations.
- Default launch opens the disk-first Home (`OnboardingView`) showing mounted disk capacity cards, one-click `ScanSmartCheckup` (curated caches + high-frequency user folders), quick/recent folder shortcuts, and folder-picker / drop entry; scans start only when user-initiated. Full volume scanning is reserved for non-system volumes or explicit `Deep Scan (~)`, and Organize actions are disabled on disk roots, `~`, and virtual targets.
- `JunkCandidates`, `LargestFiles`, duplicate results, and bulk selections must exclude protected and whitelisted paths.
- Automatic cleanup selection may include only candidates whose `safety === "safe"`. Items marked `review` require explicit user selection. This is a recommendation policy, not the mutation security boundary; the cleaner authorizes paths through protection checks.

### Protected paths

- `config.ProtectionMatcher` is the single source of truth for hard system protection and user whitelist matching.
- Root (`/`), the exact user home directory, system prefixes, credential directories, and user-whitelisted paths are protected. Current prefix details live in `initSystemProtected`; do not duplicate a second matcher.
- Path protection is prefix-aware by path segment. Do not replace it with naive string-prefix checks.
- Validate protection when producing previews/plans and again immediately before each mutation.

### Cleanup

- User cleanup must call the injected `cleaner.TrashFunc`, wired in production to `mygo.Shell.TrashItem`.
- Never use `os.Remove`, `os.RemoveAll`, or shell deletion for user-selected content.
- `PreviewCleanup` and `MoveToTrash` independently validate every path. A cleanup preview is not authorization to bypass execution-time validation.
- The confirmation surface must reflect backend preview items, including `blocked` and `blockNote`; frontend candidate metadata is not authoritative.
- Per-item failures remain visible in `TrashBatchResult`; do not report an entire partial batch as successful. Reconcile frontend state using only `TrashItemResult` entries whose `success` is true.

### Organization and undo

- Manual folder organization must generate and display an `OrganizePlan` before applying it. Plans are held only in memory, expire on restart, and must be applied by exact `PlanID`; unchecked files travel as `ExcludedPaths`.
- Background watching (`internal/watcher`) is strictly opt-in per explicit folder rule (`WatchRule`), starts with empty rules by default, and applies only to newly arriving or renamed top-level items (never pre-existing clutter) after temporary-download filtering (`IsTemporaryFile`) and two-step file stability probing. Rules support `auto` (silent move + optional notification) or `notify` (notification only, no mutation).
- Respect exclusions and re-check `config.ProtectionMatcher` (system guardrails + user whitelist) during both manual apply and background auto-organize execution.
- Skip symbolic links, existing category/date destination folders, protected paths, and ordinary directories unless `OrganizeDirs` is enabled. macOS bundles are atomic movable items categorized as applications; never descend into them.
- Resolve destination collisions by renaming; never overwrite existing files.
- Manual organization persists at most the latest 20 undo batches in `organize_history.json`. Background auto-organize persists up to 100 individual moves in `auto_organize_history.json` so background activity never evicts manual undo batches. Undo reverses moves without overwriting and may remove only empty directories recorded as created by that move/batch; it must never recursively delete content.

## 4. Go↔TypeScript and MyGo Rules

- Never hand-edit `src/mygo.ts`.
- Run `GOFLAGS=-buildvcs=false bun run generate` after changing any MyGo-exposed surface: exported bound methods on `Sift` anywhere in the `main` package (including `main.go` and `thumb.go`), event declarations/types, or structs in `internal/model/types.go`.
- Commit the regenerated `src/mygo.ts` with the source change and migrate every frontend caller in the same change. Do not add compatibility aliases for obsolete generated names.
- Pass native dialog copy from the frontend through `model.DialogPrompt`; do not introduce a second translation table in Go.
- Keep `mygo.config.ts` as the source of app identity, frontend commands, binding destination, and build output.
- Keep `main.go`'s `WindowOptions.BackgroundColor` synchronized with `--win-bg` in both theme modes.

The supported product surface is macOS. `dev:ios` and `dev:android` scripts exist in `package.json`, but their presence does not make those platforms acceptance targets for macOS-specific filesystem, Finder, Quick Look, Trash, or dialog behavior.

## 5. Frontend, Theme, and Accessibility

### State ownership

- Keep cross-view workflow state and native calls in `src/App.tsx`. Components receive typed data and callbacks; do not create competing scan, selection, preview, or task-progress state.
- Keep the filter/action toolbars outside scrolling result regions.
- Preserve Finder-style `Space` Quick Look and `⌘F` / `Ctrl+F` search behavior.
- Large lists and drawers must remain incrementally rendered; avoid eagerly mounting thousands of rows.

### Theme source of truth

- `src/index.css` is the only source of theme token values and shared control primitives.
- Do not hardcode hex, `rgb(...)`, or `rgba(...)` values in React components or CSS rules outside `:root` and `:root.dark`. The synchronized native window background in `main.go` is the explicit exception.
- Use semantic tokens (`--win-bg`, `--surface*`, `--ink-*`, `--line-*`, `--focus-*`, semantic status tokens, and heatmap tokens), not duplicated literal values.
- Canvas code, including `TimeWheel`, must resolve live CSS custom properties with `getComputedStyle` so theme changes apply without parallel palettes.
- Current window geometry is defined in `main.go`: 400×680 default, 400×580 minimum. Verify the minimum size and long translations after layout changes.

### Accessibility

- Meet WCAG 2.1 AA: text contrast at least 4.5:1; focus rings and meaningful UI indicators at least 3:1.
- Every interactive element must be keyboard operable and expose the appropriate native semantics or ARIA state (`aria-label`, `aria-pressed`, `aria-checked`, `aria-expanded`, or `aria-selected`).
- Closed drawers, menus, and slide-over panels must not remain focusable or visible to assistive technology; use `inert` and `aria-hidden` where applicable.
- Preserve visible neutral focus rings and respect `prefers-reduced-motion`.
- Icon-only buttons require localized accessible names and tooltips where the action is not self-evident.

## 6. Localization

Supported preferences are `"system"` plus `en`, `zh-CN`, `zh-TW`, `ja`, `ko`, `de`, `fr`, and `es`.

- User-visible frontend strings belong in the strict `Messages` interface and every locale file. Do not add fallback English literals inside components.
- Use `Intl.DateTimeFormat` through existing helpers for dates and month labels; do not hand-build locale-specific date strings.
- BCP-47 matching belongs in `src/i18n/index.ts`; persisted-language normalization belongs in `internal/config/config.go`.
- Localized organization folder names belong in `scanner.LocalizedFolderName`. `AllKnownCategoryFolders` must include every locale so changing language never nests a previously organized folder.

When adding a locale:

1. Extend `Locale` and `Messages` in `src/i18n/types.ts`, add the locale file, and register it in `SUPPORTED_LOCALES`, `MESSAGES`, and `matchSupportedLocale`.
2. Add Go-side language normalization if needed.
3. Add every localized organization destination and include it in `AllKnownCategoryFolders`.
4. Regenerate bindings if a shared model changed.
5. Verify the 400 px minimum width with the longest labels in `CleanList`, `TimeWheel`, `FooterDock`, and `SettingsView`.

## 7. Change Workflow

Before editing:

1. Read the complete module being changed and its callers. Reuse the existing interface rather than adding a parallel path.
2. For MyGo lifecycle or native APIs, follow `.agents/skills/mygo-maintenance/SKILL.md` when that skill is available.
3. Identify whether the change crosses the generated binding, safety, localization, theme, or persistence interfaces.

While editing:

- Keep changes scoped; remove code and generated declarations made obsolete by a clean cutover.
- Preserve user changes already present in the worktree.
- Add or update permanent tests only for consumer-visible behavior, safety invariants, boundaries, transitions, and error modes. Do not test source text or simple forwarding.
- Backend filesystem tests must use `t.TempDir()` and an injected fake `TrashFunc`; never touch real user files or Trash.

## 8. Commands and Verification

| Purpose | Command | Run when |
|---|---|---|
| Native app with Vite HMR | `bun run dev` | Interactive macOS UI verification |
| Standalone Vite frontend | `bun run dev:web` | Browser-only frontend inspection; native methods are unavailable |
| Frontend typecheck | `bun run typecheck` | Narrow TypeScript-only changes |
| Frontend typecheck + bundle | `bun run build:web` | Any frontend, styling, i18n, or generated-binding change |
| Regenerate bindings | `GOFLAGS=-buildvcs=false bun run generate` | MyGo-exposed Go contract changes |
| Backend tests | `CGO_ENABLED=0 go test -buildvcs=false ./...` | Any Go behavior or shared model change |
| Go compile | `go build -buildvcs=false ./...` | Any Go or generated-contract change |
| Full app/package build | `bun run build` | Release/package changes or when explicitly requested |

Use the narrowest check that exercises the changed behavior, then add checks for every crossed interface. There is no frontend test runner. Current backend automation is one integration test covering ordinary scan/analyze, protection, duplicates, mocked Trash, organization, and undo; cache scanning, cancellation/events, thumbnails, config normalization, locale completeness, and native window wiring need focused verification when changed.

- Go-only behavior: targeted Go test, then backend tests and Go compile.
- Frontend/UI/i18n/theme: `bun run build:web` plus verification in the actual native surface at 400 px width, light/dark mode, keyboard navigation, and reduced motion as relevant.
- Shared model or bound method/event: regenerate first, review the generated diff, then run backend tests, Go compile, and frontend build.
- Cleanup/organize safety: exercise preview and execution against temporary files, including protected paths, partial failure/cancellation, collision handling, and undo as relevant.
- Documentation-only changes: verify referenced paths, symbols, scripts, and invariants against the repository; runtime builds are unnecessary unless the documentation changes an executable contract.

Before finishing, confirm:

- No hand edits to `src/mygo.ts` and no stale generated bindings.
- No direct permanent deletion path for user content.
- No protection check removed from mutation time.
- No new unlocalized user-visible strings.
- No color literals outside the theme roots, except the synchronized native background.
- Affected callers, tests, and this guide are updated together.
