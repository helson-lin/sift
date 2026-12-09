import React, { memo } from "react";
import type { Messages } from "../../i18n";
import type { CleanCategoryChip } from "../../types/clean";
import { formatBytes } from "../../utils/format";

interface CategoryBreakdownCardProps {
  chips: CleanCategoryChip[];
  activeKey: string | null;
  onToggleChip: (key: string | null) => void;
  t: Messages;
}

export const CategoryBreakdownCard: React.FC<CategoryBreakdownCardProps> = memo(({
  chips,
  activeKey,
  onToggleChip,
  t,
}) => {
  if (chips.length === 0) return null;
  const maxBytes = Math.max(1, chips[0]?.bytes ?? 1);

  return (
    <div className="d-wide-only d-panel flex-col gap-1" style={{ padding: "8px" }}>
      {activeKey && (
        <div className="flex items-center justify-end px-1 pb-0.5">
          <button
            type="button"
            onClick={() => onToggleChip(null)}
            className="text-[10.5px] font-medium border-none bg-transparent cursor-pointer px-1 py-0.5 rounded-[4px] hover:bg-[var(--surface-muted)] transition-colors"
            style={{ color: "var(--ink-2)" }}
          >
            {t.clearSel}
          </button>
        </div>
      )}
      {chips.map((chip) => {
        const active = activeKey === chip.key;
        const label = chip.isReview
          ? t.review
          : t.categories[chip.key] ?? chip.key;
        const pct = Math.max(4, Math.min(100, (chip.bytes / maxBytes) * 100));
        return (
          <button
            key={chip.key}
            type="button"
            aria-pressed={active}
            onClick={() => onToggleChip(active ? null : chip.key)}
            className={`w-full text-left px-2 py-1.5 rounded-[7px] cursor-pointer transition-colors flex flex-col gap-1 border border-transparent ${
              active ? "" : "bg-transparent hover:bg-[var(--surface-hover)]"
            }`}
            style={
              active
                ? {
                    background: chip.isReview
                      ? "var(--amber-soft)"
                      : "var(--emerald-soft)",
                  }
                : undefined
            }
          >
            <div className="flex items-center justify-between gap-2 text-[11.5px]">
              <span
                className="truncate font-medium"
                style={{
                  color: active
                    ? chip.isReview
                      ? "var(--amber)"
                      : "var(--emerald)"
                    : "var(--ink-1)",
                  fontWeight: active ? 600 : 500,
                }}
              >
                {label}
              </span>
              <span
                className="text-[10.5px] tabular shrink-0"
                style={{
                  color: active
                    ? chip.isReview
                      ? "var(--amber)"
                      : "var(--emerald)"
                    : "var(--ink-3)",
                }}
              >
                {t.wheelSummary(chip.count, formatBytes(chip.bytes))}
              </span>
            </div>
            <div
              className="h-[3px] w-full rounded-full overflow-hidden"
              style={{ background: "var(--surface-muted)" }}
            >
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{
                  width: `${pct}%`,
                  background: chip.isReview ? "var(--amber)" : "var(--emerald)",
                  opacity: active ? 0.95 : 0.65,
                }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
});
