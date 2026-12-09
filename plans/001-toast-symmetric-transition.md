# 001 — Symmetric Enter/Exit Transition for Bottom Toast

- **Status**: DONE
- **Commit**: bbcff06
- **Severity**: HIGH
- **Category**: Interruptibility / Spatial consistency / Performance
- **Estimated scope**: 2 files (`src/index.css`, `src/App.tsx`), ~35 lines

## Problem

The bottom status toast in `src/App.tsx:896-919` attempts a fade/slide transition on the outer container using `transition-all duration-200`, but conditionally unmounts the inner toast pill via `{toast && (...)}` as soon as `toast` resets to `null` after 2600 ms (`src/App.tsx:127-131`). As a result:

1. **The exit animation never plays** — the toast teleports off screen in a single frame instead of sliding back down the bottom edge it entered from.
2. **`transition-all` animates unintended properties** instead of GPU-composited `transform` and `opacity` only.
3. **Hardcoded pixel offset (`translateY(6px)`)** instead of percentage travel (`translate3d(0, 100%, 0)`), and no `prefers-reduced-motion` handling.

Current code:

```tsx
/* src/App.tsx:110-131 — current */
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
...
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);
```

```tsx
/* src/App.tsx:896-919 — current */
      {/* Centered Bottom Toast (above footer, never obscures hero readout or clips) */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-3 bottom-[66px] z-50 flex justify-center transition-all duration-200"
        style={{
          opacity: toast ? 1 : 0,
          transform: toast ? "translateY(0)" : "translateY(6px)",
        }}
      >
        {toast && (
          <div
            className="max-w-full min-[600px]:max-w-[440px] truncate px-3 py-1.5 rounded-[8px] text-[11.5px] font-medium"
            style={{
              background: "var(--toast-bg)",
              color: "var(--toast-fg)",
              border: "1px solid var(--toast-border)",
              boxShadow: "var(--toast-shadow)",
            }}
          >
            {toast}
          </div>
        )}
      </div>
```

## Target

Keep the toast pill mounted with its last non-empty message while closing, driven by CSS transitions (so rapid consecutive `showToast` calls smoothly retarget mid-flight rather than restarting from zero). Enter and exit symmetrically from the bottom edge using percentage translation (`translate3d(0, 100%, 0)`), animating only `transform` and `opacity`.

```css
/* src/index.css — target */
.d-toast-wrap {
  pointer-events: none;
  position: fixed;
  left: 12px;
  right: 12px;
  bottom: 66px;
  z-index: 50;
  display: flex;
  justify-content: center;
  opacity: 0;
  transform: translate3d(0, 100%, 0);
  visibility: hidden;
  transition:
    transform 160ms cubic-bezier(0.23, 1, 0.32, 1),
    opacity 160ms ease-out,
    visibility 0s linear 160ms;
}

.d-toast-wrap.open {
  opacity: 1;
  transform: translate3d(0, 0, 0);
  visibility: visible;
  transition:
    transform 200ms var(--spring),
    opacity 180ms ease-out,
    visibility 0s linear 0s;
}

@starting-style {
  .d-toast-wrap.open {
    opacity: 0;
    transform: translate3d(0, 100%, 0);
  }
}
```

Reduced-motion handling (drop position movement, keep gentle opacity feedback):

```css
@media (prefers-reduced-motion: reduce) {
  .d-toast-wrap,
  .d-toast-wrap.open {
    transform: none !important;
    transition: opacity 150ms ease, visibility 0s linear 150ms !important;
  }
  .d-toast-wrap.open {
    transition: opacity 150ms ease, visibility 0s linear 0s !important;
  }
}
```

## Repo conventions to follow

- All motion tokens and component primitives live in `src/index.css`. Do NOT introduce hardcoded color literals outside `:root` and `:root.dark`.
- The repo's shared spring curve token is `--spring: cubic-bezier(0.22, 1, 0.36, 1)` at `src/index.css:98`.
- **Exemplar**: `.d-drawer` at `src/index.css:806-827` uses `transform: translate3d(0, 100%, 0)` with `visibility: hidden` + delayed `visibility 0s linear <exitDuration>` on close and `0s` delay on `.open`, keeping closed surfaces non-interactive and cleanly composited.
- **Reduced motion exemplar**: `@media (prefers-reduced-motion: reduce)` at `src/index.css:996-1009`.

## Steps

1. **Edit `src/index.css`**:
   - Right after `.d-drawer.open` / its `@media (min-width: 600px)` block (after line 837), add `.d-toast-wrap`, `.d-toast-wrap.open`, and `@starting-style { .d-toast-wrap.open { ... } }` from Target above.
   - Inside `@media (prefers-reduced-motion: reduce)` (lines 996-1009), add the `.d-toast-wrap` reduced-motion override from Target above so movement is removed while `opacity 150ms ease` remains.

2. **Edit `src/App.tsx`**:
   - Near `src/App.tsx:110-131`, split toast visibility from retained text so the pill stays mounted during its 160 ms exit transition, and clear `toastTimerRef` on unmount:
     ```tsx
     const [toast, setToast] = useState<{ text: string; open: boolean }>({
       text: "",
       open: false,
     });
     const toastTimerRef = useRef<number | null>(null);
     ```
     ```tsx
     const showToast = useCallback((msg: string) => {
       setToast({ text: msg, open: true });
       if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
       toastTimerRef.current = window.setTimeout(() => {
         setToast((prev) => ({ ...prev, open: false }));
       }, 2600);
     }, []);
     ```
     Add a cleanup `useEffect` (or inside an existing unmount cleanup) to clear `toastTimerRef.current` on unmount.
   - Replace `src/App.tsx:896-919` with:
     ```tsx
     {/* Centered Bottom Toast (above footer, never obscures hero readout or clips) */}
     <div
       role="status"
       aria-live="polite"
       aria-atomic="true"
       className={`d-toast-wrap ${toast.open ? "open" : ""}`}
     >
       {toast.text && (
         <div
           className="max-w-full min-[600px]:max-w-[440px] truncate px-3 py-1.5 rounded-[8px] text-[11.5px] font-medium"
           style={{
             background: "var(--toast-bg)",
             color: "var(--toast-fg)",
             border: "1px solid var(--toast-border)",
             boxShadow: "var(--toast-shadow)",
           }}
         >
           {toast.text}
         </div>
       )}
     </div>
     ```

## Boundaries

- Do NOT touch `FooterDock.tsx`, `SettingsView.tsx`, or any Go files.
- Do NOT change toast colors, padding, z-index (`50`), bottom offset (`66px`), or the 2600 ms auto-dismiss timeout.
- Do NOT add any animation library or new dependencies.
- If `src/App.tsx` or `src/index.css` has drifted from commit `bbcff06` and the excerpts above do not match, STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - Run `bun run build:web` in `/Volumes/Oimi/project/sift` → exits 0 with zero TypeScript or CSS errors.
  - Confirm `transition-all` is no longer present on the toast container.
- **Feel check**:
  - Run `bun run dev` (or `bun run dev:web`), trigger a toast (e.g. scan complete, reset rules, or add whitelist), and verify:
    - Toast rises cleanly from the bottom edge (`200ms`) and exits smoothly back down the same bottom edge (`160ms`) after 2.6 s instead of snapping off.
    - Triggering two toasts rapidly (e.g. during exit) smoothly retargets the toast back into view without jumping or restarting from zero.
    - In DevTools Animations panel at 10% playback speed, confirm no text disappearance occurs before opacity hits `0`.
    - Enable `prefers-reduced-motion: reduce` in DevTools Rendering panel and confirm the toast fades cleanly in/out (`150ms`) with zero vertical travel.
    - Confirm at 400 px minimum width in both light and dark modes that the toast stays centered above the 56 px footer without clipping.
- **Done when**: `bun run build:web` passes, exit animation visibly completes before hiding, rapid triggers retarget cleanly, and reduced-motion degrades to fade-only.
