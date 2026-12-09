import React from "react";
import { ArrowDownWideNarrow, Clock, Search, X } from "lucide-react";
import type { Messages } from "../../i18n";
import type { CleanCategoryChip, CleanFilter, CleanSort } from "../../types/clean";
import { formatBytes } from "../../utils/format";

interface CleanToolbarProps {
  filterOptions: Array<{ key: CleanFilter; label: string }>;
  filter: CleanFilter;
  onChangeFilter: (f: CleanFilter) => void;
  searchQuery: string;
  onChangeSearchQuery: (q: string) => void;
  searchOpen: boolean;
  onToggleSearchOpen: () => void;
  onCloseSearch: () => void;
  inlineSearchInputRef: React.RefObject<HTMLInputElement | null>;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  sortBy: CleanSort;
  onToggleSort: () => void;
  selectedCount: number;
  smartSelectableCount: number;
  allSmartSelected: boolean;
  hasActiveQuery: boolean;
  onSmartSelectAction: () => void;
  categoryChips: CleanCategoryChip[];
  categoryChip: string | null;
  onChangeCategoryChip: (key: string | null) => void;
  t: Messages;
}

export const CleanToolbar: React.FC<CleanToolbarProps> = ({
  filterOptions,
  filter,
  onChangeFilter,
  searchQuery,
  onChangeSearchQuery,
  searchOpen,
  onToggleSearchOpen,
  onCloseSearch,
  inlineSearchInputRef,
  searchInputRef,
  sortBy,
  onToggleSort,
  selectedCount,
  smartSelectableCount,
  allSmartSelected,
  hasActiveQuery,
  onSmartSelectAction,
  categoryChips,
  categoryChip,
  onChangeCategoryChip,
  t,
}) => {
  const showClearSelection = allSmartSelected || (filter === "large" && !hasActiveQuery && selectedCount > 0);

  return (
    <div
      className="shrink-0 px-3 pt-2 pb-1.5 flex flex-col gap-1.5"
      style={{
        background: "var(--win-bg)",
        borderBottom: "1px solid var(--line-subtle)",
      }}
    >
      {/* Compact Toolbar: 4 Filter Tabs | Search (inline on wide pane) + Sort + Smart Select Safe */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-0.5 min-w-0 overflow-x-auto d-no-scrollbar">
          {filterOptions.map((opt) => {
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeFilter(opt.key)}
                className="h-[26px] px-1.5 rounded-[6px] text-[11px] cursor-pointer whitespace-nowrap transition-colors shrink-0"
                style={{
                  background: active ? "var(--surface)" : "transparent",
                  color: active ? "var(--ink-1)" : "var(--ink-2)",
                  fontWeight: active ? 600 : 500,
                  border: active ? "1px solid var(--line-ctrl)" : "1px solid transparent",
                }}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {/* Wide-Pane Always-Visible Compact Search Box */}
          <div className="d-list-wide-only d-search-box h-[26px] w-[164px] focus-within:w-[210px] rounded-[6px] px-2 items-center gap-1.5">
            <Search size={11.5} strokeWidth={1.85} style={{ color: "var(--ink-3)" }} className="shrink-0" />
            <input
              ref={inlineSearchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => onChangeSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  onChangeSearchQuery("");
                  e.currentTarget.blur();
                }
              }}
              placeholder={t.searchPlaceholder}
              aria-label={t.searchToggle}
              className="flex-1 min-w-0 bg-transparent border-none outline-none text-[11px]"
              style={{ color: "var(--ink-1)" }}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label={t.clearSel}
                onClick={() => onChangeSearchQuery("")}
                className="w-4 h-4 rounded-full inline-flex items-center justify-center border-none bg-transparent cursor-pointer shrink-0"
                style={{ color: "var(--ink-3)" }}
              >
                <X size={10.5} strokeWidth={2.2} />
              </button>
            )}
          </div>

          {/* Narrow-Pane Collapsible Search Toggle Button */}
          <button
            type="button"
            className="d-list-narrow-only d-btn d-btn-ghost sub icon-only"
            title={t.searchToggle}
            aria-label={t.searchToggle}
            aria-pressed={searchOpen}
            onClick={onToggleSearchOpen}
            style={
              searchOpen || searchQuery
                ? { background: "var(--surface)", color: "var(--ink-1)", borderColor: "var(--line-ctrl)" }
                : undefined
            }
          >
            <Search size={12.5} strokeWidth={1.85} />
          </button>

          <button
            type="button"
            className="d-btn d-btn-ghost sub icon-only"
            title={`${t.sortToggle}: ${sortBy === "size" ? t.sortSize : t.sortOldest}`}
            aria-label={t.sortToggle}
            aria-pressed={sortBy === "oldest"}
            onClick={onToggleSort}
            style={
              sortBy === "oldest"
                ? { background: "var(--surface)", color: "var(--ink-1)", borderColor: "var(--line-ctrl)" }
                : undefined
            }
          >
            {sortBy === "size" ? (
              <ArrowDownWideNarrow size={13} strokeWidth={1.85} />
            ) : (
              <Clock size={12.5} strokeWidth={1.85} />
            )}
          </button>

          {(selectedCount > 0 || smartSelectableCount > 0) && (
            <button
              type="button"
              className="d-btn d-btn-ghost sub"
              style={
                !allSmartSelected && smartSelectableCount > 0 && filter !== "large"
                  ? { color: "var(--emerald)", fontWeight: 600 }
                  : undefined
              }
              onClick={onSmartSelectAction}
            >
              {showClearSelection
                ? t.clearSel
                : filter === "large"
                  ? t.selectAll
                  : t.selectSafe(smartSelectableCount)}
            </button>
          )}
        </div>
      </div>

      {/* Expandable Compact Search Input (Narrow pane only; wide pane uses inline input above) */}
      {searchOpen && (
        <div className="d-list-narrow-only d-search-box h-[28px] rounded-[7px] px-2 flex items-center gap-1.5">
          <Search size={12} strokeWidth={1.8} style={{ color: "var(--ink-3)" }} className="shrink-0" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => onChangeSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                onCloseSearch();
              }
            }}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchToggle}
            className="flex-1 min-w-0 bg-transparent border-none outline-none text-[11.5px]"
            style={{ color: "var(--ink-1)" }}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label={t.clearSel}
              onClick={() => onChangeSearchQuery("")}
              className="w-4 h-4 rounded-full inline-flex items-center justify-center border-none bg-transparent cursor-pointer"
              style={{ color: "var(--ink-3)" }}
            >
              <X size={11} strokeWidth={2.2} />
            </button>
          )}
        </div>
      )}

      {/* Horizontal Category Size Summary Chips (Narrow layout only; wide layout uses sidebar breakdown) */}
      {categoryChips.length >= 2 && (
        <div className="d-narrow-only flex items-center gap-1 overflow-x-auto d-no-scrollbar">
          {categoryChips.map((chip) => {
            const active = categoryChip === chip.key;
            const label = chip.isReview
              ? t.review
              : t.categories[chip.key] ?? chip.key;
            return (
              <button
                key={chip.key}
                type="button"
                aria-pressed={active}
                onClick={() => onChangeCategoryChip(categoryChip === chip.key ? null : chip.key)}
                className="h-[22px] px-2 rounded-full text-[10.5px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                style={{
                  background: active
                    ? chip.isReview
                      ? "var(--amber-soft)"
                      : "var(--emerald-soft)"
                    : "var(--surface)",
                  color: active
                    ? chip.isReview
                      ? "var(--amber)"
                      : "var(--emerald)"
                    : "var(--ink-2)",
                  border: active
                    ? "1px solid var(--line-ctrl-hover)"
                    : "1px solid var(--line-subtle)",
                  fontWeight: active ? 600 : 500,
                }}
              >
                <span>{label}</span>
                <span className="tabular font-mono-ui text-[10px]" style={{ opacity: active ? 0.95 : 0.78 }}>
                  {formatBytes(chip.bytes)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
