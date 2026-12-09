# 003 — Quiet Completion Entrance for All-Clear Empty States

- **Status**: DONE
- **Commit**: bbcff06
- **Severity**: LOW
- **Category**: Missed opportunities / Cohesion & tokens
- **Estimated scope**: 3 files (`src/index.css`, `src/components/CleanList.tsx`, `src/components/OrganizeList.tsx`), ~35 lines

## Problem

When a user finishes cleaning all junk items or organizing all files into folders, the "All clear" / "Already tidy" completion state (`src/components/CleanList.tsx:1197-1248` and `src/components/OrganizeList.tsx:111-131`) snaps onto the screen instantaneously with zero transition. Because this is a rare, high-satisfaction completion moment, it is eligible for a single restrained entrance beat that confirms the task is done without delaying interaction.

Current code:

```tsx
/* src/components/CleanList.tsx:1197-1219 — current */
        <div className="flex-1 flex flex-col items-center justify-center text-center px-5 py-7 gap-2.5">
          <div
            className="w-11 h-11 rounded-full inline-flex items-center justify-center"
            style={{
              background: "var(--emerald-soft)",
              color: "var(--emerald)",
            }}
          >
            <Check size={20} strokeWidth={2.2} />
          </div>
          <div
            className="text-[15px] font-semibold tracking-[-0.015em]"
            style={{ color: "var(--ink-1)" }}
          >
            {t.clearTitle}
          </div>
          <div
            className="text-[12px] leading-relaxed max-w-[240px]"
            style={{ color: "var(--ink-2)" }}
          >
            {t.clearSub(cutoffDays)}
          </div>
```

```tsx
/* src/components/OrganizeList.tsx:112-131 — current */
        <div className="flex-1 flex flex-col items-center justify-center text-center px-5 py-7 gap-2">
          <div
            className="w-11 h-11 rounded-full inline-flex items-center justify-center"
            style={{ background: "var(--emerald-soft)", color: "var(--emerald)" }}
          >
            <Check size={20} strokeWidth={2.2} />
          </div>
          <div
            className="text-[15px] font-semibold tracking-[-0.015em]"
            style={{ color: "var(--ink-1)" }}
          >
            {t.orgEmptyTitle}
          </div>
          <div
            className="text-[12px] leading-relaxed max-w-[250px]"
            style={{ color: "var(--ink-2)" }}
          >
            {t.orgEmptySub(plan?.skippedCount ?? 0)}
          </div>
        </div>
```

## Target

Use pure CSS `@starting-style` transitions (no JS timers, no `@keyframes`, zero interaction blocking) so the green check badge settles gently from `scale(0.92)` + `opacity: 0` (never `scale(0)`), followed 40 ms later by the title/subtitle rising `6px` into place. Only `transform` and `opacity` are animated; action buttons remain immediately clickable.

```css
/* src/index.css — target */
.d-empty-badge {
  opacity: 1;
  transform: scale(1);
  transition:
    transform 240ms var(--spring),
    opacity 200ms ease-out;
}

.d-empty-copy {
  opacity: 1;
  transform: translate3d(0, 0, 0);
  transition:
    transform 200ms var(--spring) 40ms,
    opacity 180ms ease-out 40ms;
}

@starting-style {
  .d-empty-badge {
    opacity: 0;
    transform: scale(0.92);
  }
  .d-empty-copy {
    opacity: 0;
    transform: translate3d(0, 6px, 0);
  }
}
```

Reduced-motion handling (drop scale/translate and stagger delay, keep gentle opacity fade):

```css
@media (prefers-reduced-motion: reduce) {
  .d-empty-badge,
  .d-empty-copy {
    transform: none !important;
    transition: opacity 150ms ease !important;
    transition-delay: 0ms !important;
  }
}
```

## Repo conventions to follow

- Shared spring curve: `--spring: cubic-bezier(0.22, 1, 0.36, 1)` (`src/index.css:98`).
- All animation utility classes live in `src/index.css`; components remain clean and use semantic tokens (`--emerald-soft`, `--emerald`, `--ink-1`, `--ink-2`).
- Reduced-motion overrides live in the `@media (prefers-reduced-motion: reduce)` block at the bottom of `src/index.css:996-1009`.

## Steps

1. **Edit `src/index.css`**:
   - Add `.d-empty-badge`, `.d-empty-copy`, and their `@starting-style` block near the onboarding/surface rules (e.g. after `.d-cache-card:active` or in the transitions section).
   - Add the `.d-empty-badge, .d-empty-copy` reduced-motion rule inside `@media (prefers-reduced-motion: reduce)` (`src/index.css:996-1009`).

2. **Edit `src/components/CleanList.tsx`**:
   - In the main empty state (`src/components/CleanList.tsx:1197-1219`):
     - Add `d-empty-badge` to the `w-11 h-11 rounded-full` check badge `<div>`.
     - Add `d-empty-copy` to the title (`{t.clearTitle}`) and subtitle (`{t.clearSub(cutoffDays)}`) `<div>` elements.
   - Leave `scanningPlaceholder` (`src/components/CleanList.tsx:746-764`) and the duplicate-search empty state (`src/components/CleanList.tsx:995-1010`) untouched — search empty states are high-frequency and must appear instantaneously.

3. **Edit `src/components/OrganizeList.tsx`**:
   - In the empty-plan completion state (`src/components/OrganizeList.tsx:112-131`):
     - Add `d-empty-badge` to the `w-11 h-11 rounded-full` check badge `<div>`.
     - Add `d-empty-copy` to the title (`{t.orgEmptyTitle}`) and subtitle (`{t.orgEmptySub(plan?.skippedCount ?? 0)}`) `<div>` elements.

## Boundaries

- Do NOT animate `scanningPlaceholder`, filter/search empty states, or list rows (`FileRow`).
- Do NOT change any copy, button layout, or `aria` semantics.
- Do NOT use `scale(0)` or `@keyframes`.
- Do NOT add new dependencies.
- If `CleanList.tsx` or `OrganizeList.tsx` has drifted from commit `bbcff06`, STOP and report instead of improvising.

## Verification

- **Mechanical**:
  - Run `bun run build:web` in `/Volumes/Oimi/project/sift` → exits 0 with zero TypeScript or CSS errors.
- **Feel check**:
  - Run `bun run dev`, complete a cleanup or open an already-clean folder / switch to Organize on an already-organized folder, and verify:
    - The green check badge gently settles in from `scale(0.92)` (`240ms`) and the title/subtitle follow `40ms` later (`200ms`) with a crisp, restrained feel — no bounce, no sluggishness.
    - Action buttons (`查看大文件` / `前往整理` / `重置时间`) respond immediately on click even during the 240 ms entrance.
    - In DevTools Animations panel at 10% speed, verify the badge starts at `scale(0.92)` (never `0`) and copy slides `6px` upward.
    - Toggle `prefers-reduced-motion: reduce` in DevTools Rendering panel and confirm movement/scale/delay disappear while a calm `150ms` opacity fade remains.
    - Confirm that typing a non-matching search query in the duplicate tab still shows its empty state instantaneously without entrance motion.
- **Done when**: `bun run build:web` passes, both completion empty states use `@starting-style` with the exact tokens above, and reduced-motion degrades cleanly to fade-only.
