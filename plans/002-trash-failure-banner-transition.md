# 002 — Smooth Reveal and Dismiss for Partial Trash Failure Banner

- **Status**: DONE
- **Commit**: bbcff06
- **Severity**: MEDIUM
- **Category**: Missed opportunities / Spatial consistency / Accessibility
- **Estimated scope**: 2 files (`src/index.css`, `src/components/FooterDock.tsx`), ~45 lines

## Problem

When one or more files fail to move to Trash, `FooterDock` renders a warning banner (`role="alert"`) directly above the docked 56 px footer (`src/components/FooterDock.tsx:243-289`) using a bare conditional `{trashFailures.length > 0 && !isDrawerVisible && (...)}`. It pops in abruptly and teleports out on Dismiss, snapping the scrollable list height above it with no spatial bridge — even though the review drawer right next to it (`.d-drawer`, `src/index.css:806-827`) glides smoothly from the exact same footer seam.

Current code:

```tsx
/* src/components/FooterDock.tsx:242-289 — current */
      {/* Partial Trash Failure Banner (never silently drop per-item Trash failures) */}
      {trashFailures.length > 0 && !isDrawerVisible && (
        <div
          role="alert"
          className="shrink-0 px-3 py-2 z-20 flex flex-col gap-1.5"
          style={{
            background: "var(--amber-soft)",
            borderTop: "1px solid var(--line-ctrl)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold min-w-0 truncate"
              style={{ color: "var(--amber)" }}
            >
              <AlertTriangle size={13} strokeWidth={2} className="shrink-0" />
              <span className="truncate">{t.trashFailedTitle(trashFailures.length)}</span>
            </span>
            <button
              type="button"
              className="d-btn d-btn-ghost sub shrink-0"
              onClick={onDismissFailures}
            >
              {t.dismiss}
            </button>
          </div>
          <div className="d-scroll max-h-[84px] flex flex-col gap-1">
            {trashFailures.slice(0, 8).map((f) => (
              <div
                key={f.path}
                className="flex items-center justify-between gap-2 text-[10.5px] px-2 py-1 rounded-[6px]"
                style={{
                  background: "var(--surface)",
                  color: "var(--ink-2)",
                  border: "1px solid var(--line-subtle)",
                }}
              >
                <span className="truncate font-medium" title={f.path} style={{ color: "var(--ink-1)" }}>
                  {folderBaseName(f.path)}
                </span>
                <span className="truncate max-w-[60%] text-right" title={f.error}>
                  {f.error}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
```

## Target

Keep the banner shell mounted using a grid-rows collapse wrapper (`.d-failure-banner`, extending the repo's `.d-collapse` pattern) with a subtle inner upward slide (`translate3d(0, 8px, 0)` → `translate3d(0, 0, 0)`) and opacity fade, while retaining the last non-empty `trashFailures` list during its 170 ms close transition. Closed state MUST set `aria-hidden="true"` and `inert` so the Dismiss button cannot receive keyboard focus when collapsed.

```css
/* src/index.css — target */
.d-failure-banner {
  flex-shrink: 0;
  z-index: 20;
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  visibility: hidden;
  transition:
    grid-template-rows 170ms cubic-bezier(0.23, 1, 0.32, 1),
    opacity 140ms ease-out,
    visibility 0s linear 170ms;
}

.d-failure-banner.open {
  grid-template-rows: 1fr;
  opacity: 1;
  visibility: visible;
  transition:
    grid-template-rows 220ms var(--spring),
    opacity 180ms ease-out,
    visibility 0s linear 0s;
}

.d-failure-banner > .d-failure-banner-inner {
  overflow: hidden;
  min-height: 0;
}

.d-failure-banner-body {
  transform: translate3d(0, 8px, 0);
  transition: transform 170ms cubic-bezier(0.23, 1, 0.32, 1);
}

.d-failure-banner.open .d-failure-banner-body {
  transform: translate3d(0, 0, 0);
  transition: transform 220ms var(--spring);
}
```

Reduced-motion handling:

```css
@media (prefers-reduced-motion: reduce) {
  .d-failure-banner,
  .d-failure-banner.open {
    transition: opacity 150ms ease, visibility 0s linear 150ms !important;
  }
  .d-failure-banner.open {
    transition: opacity 150ms ease, visibility 0s linear 0s !important;
  }
  .d-failure-banner-body,
  .d-failure-banner.open .d-failure-banner-body {
    transform: none !important;
    transition: none !important;
  }
}
```

## Repo conventions to follow

- Shared spring curve: `--spring: cubic-bezier(0.22, 1, 0.36, 1)` (`src/index.css:98`).
- **Accordion exemplar**: `.d-collapse` (`src/index.css:756-778`) uses `display: grid; grid-template-rows: 0fr -> 1fr` with `.d-collapse-inner { overflow: hidden; min-height: 0; }` and delayed `visibility`.
- **Accessibility exemplar**: `.d-drawer` (`src/components/FooterDock.tsx:162-167`) pairs `aria-hidden={!isVisible}` and `inert={!isVisible}` on closed regions so assistive tech and `Tab` focus skip hidden controls.
- Use semantic tokens (`--amber-soft`, `--amber`, `--line-ctrl`, `--surface`, `--ink-1`, `--ink-2`, `--line-subtle`); zero hardcoded color values.

## Steps

1. **Edit `src/index.css`**:
   - Right after `.d-drawer` / its responsive media query (or right after `.d-toast-wrap` if Plan 001 is already applied), add `.d-failure-banner`, `.d-failure-banner.open`, `.d-failure-banner > .d-failure-banner-inner`, `.d-failure-banner-body`, and `.d-failure-banner.open .d-failure-banner-body` from Target above.
   - Add the `.d-failure-banner` and `.d-failure-banner-body` reduced-motion rules inside `@media (prefers-reduced-motion: reduce)` (`src/index.css:996-1009`).

2. **Edit `src/components/FooterDock.tsx`**:
   - Track the retained non-empty failure list so content stays visible while collapsing:
     ```tsx
     const [retainedFailures, setRetainedFailures] = useState<TrashItemResult[]>([]);
     useEffect(() => {
       if (trashFailures.length > 0) {
         setRetainedFailures(trashFailures);
       }
     }, [trashFailures]);
     ```
   - Compute `const isFailureBannerVisible = trashFailures.length > 0 && !isDrawerVisible;` and `const shownFailures = trashFailures.length > 0 ? trashFailures : retainedFailures;`.
   - Replace the conditional block at `src/components/FooterDock.tsx:243-289` with:
     ```tsx
     {/* Partial Trash Failure Banner (never silently drop per-item Trash failures) */}
     <div
       role={isFailureBannerVisible ? "alert" : undefined}
       aria-hidden={!isFailureBannerVisible}
       inert={!isFailureBannerVisible}
       className={`d-failure-banner ${isFailureBannerVisible ? "open" : ""}`}
     >
       <div className="d-failure-banner-inner">
         {shownFailures.length > 0 && (
           <div
             className="d-failure-banner-body px-3 py-2 flex flex-col gap-1.5"
             style={{
               background: "var(--amber-soft)",
               borderTop: "1px solid var(--line-ctrl)",
             }}
           >
             <div className="flex items-center justify-between gap-2">
               <span
                 className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold min-w-0 truncate"
                 style={{ color: "var(--amber)" }}
               >
                 <AlertTriangle size={13} strokeWidth={2} className="shrink-0" />
                 <span className="truncate">{t.trashFailedTitle(shownFailures.length)}</span>
               </span>
               <button
                 type="button"
                 tabIndex={isFailureBannerVisible ? 0 : -1}
                 className="d-btn d-btn-ghost sub shrink-0"
                 onClick={onDismissFailures}
               >
                 {t.dismiss}
               </button>
             </div>
             <div className="d-scroll max-h-[84px] flex flex-col gap-1">
               {shownFailures.slice(0, 8).map((f) => (
                 <div
                   key={f.path}
                   className="flex items-center justify-between gap-2 text-[10.5px] px-2 py-1 rounded-[6px]"
                   style={{
                     background: "var(--surface)",
                     color: "var(--ink-2)",
                     border: "1px solid var(--line-subtle)",
                   }}
                 >
                   <span className="truncate font-medium" title={f.path} style={{ color: "var(--ink-1)" }}>
                     {folderBaseName(f.path)}
                   </span>
                   <span className="truncate max-w-[60%] text-right" title={f.error}>
                     {f.error}
                   </span>
                 </div>
               ))}
             </div>
           </div>
         )}
       </div>
     </div>
     ```

## Boundaries

- Do NOT touch `App.tsx`, `CleanList.tsx`, `cleaner.go`, or how partial failure reconciliation works.
- Do NOT alter the 8-item display slice, amber color tokens, or failure error text.
- Do NOT add new dependencies.
- If `FooterDock.tsx` has drifted from commit `bbcff06`, STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - Run `bun run build:web` in `/Volumes/Oimi/project/sift` → exits 0 with zero TypeScript or CSS errors.
- **Feel check**:
  - Trigger a partial Trash failure (e.g., attempt to trash a file that becomes locked/missing or inspect in dev) and verify:
    - Banner expands smoothly upward from the footer seam (`220ms`) and collapses smoothly (`170ms`) on Dismiss or when opening the review drawer.
    - Opening the review drawer and closing it again smoothly hides and re-reveals the banner without content flash.
    - When closed, `Tab` navigation skips the Dismiss button completely (`inert` + `tabIndex={-1}`).
    - In DevTools Rendering panel with `prefers-reduced-motion: reduce`, banner fades in/out without vertical sliding.
- **Done when**: `bun run build:web` passes, banner expands/collapses cleanly above the footer, closed banner is non-focusable, and reduced-motion drops the slide.
