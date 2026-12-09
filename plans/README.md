# Animation Improvement Plans

Generated from commit `bbcff06` for Sift (`src/index.css`, `src/App.tsx`, `src/components/FooterDock.tsx`, `src/components/CleanList.tsx`, `src/components/OrganizeList.tsx`).

All plans extend Sift's existing `--spring: cubic-bezier(0.22, 1, 0.36, 1)` token in `src/index.css`, animate GPU-composited `transform` and `opacity` (or CSS grid-rows for collapse) only, and include `prefers-reduced-motion` degradation.

## Plans

| # | Plan | Severity | Category | Status |
| --- | --- | --- | --- | --- |
| 001 | [001-toast-symmetric-transition.md](001-toast-symmetric-transition.md) — Symmetric Enter/Exit Transition for Bottom Toast | HIGH | Interruptibility / Spatial consistency / Performance | DONE |
| 002 | [002-trash-failure-banner-transition.md](002-trash-failure-banner-transition.md) — Smooth Reveal and Dismiss for Partial Trash Failure Banner | MEDIUM | Missed opportunities / Spatial consistency / Accessibility | DONE |
| 003 | [003-empty-success-entrance.md](003-empty-success-entrance.md) — Quiet Completion Entrance for All-Clear Empty States | LOW | Missed opportunities / Cohesion & tokens | DONE |

## Recommended Execution Order & Dependencies

1. **001 — Toast symmetric transition** (highest leverage: fixes broken exit & removes `transition-all` on every status feedback toast).
2. **002 — Trash failure banner transition** (independent of 001; adds CSS rules in `src/index.css` right alongside `.d-drawer` / `.d-toast-wrap`).
3. **003 — Empty-success entrance** (independent polish; adds `@starting-style` rules to `src/index.css` and two class names each in `CleanList.tsx` and `OrganizeList.tsx`).

No functional dependencies exist between plans, though all three edit `src/index.css` (including the `@media (prefers-reduced-motion: reduce)` block), so execute them sequentially to avoid merge conflicts.

## Executing a Plan

Run any plan with `improve-animations execute plans/<filename>.md` or hand the plan file directly to an execution agent.
