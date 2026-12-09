import React, { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import type { DuplicateGroup, FileEntry, JunkCandidate } from "../mygo";
import type { Locale, Messages } from "../i18n";
import type { CleanCategoryChip, CleanFilter, CleanSort, UnifiedRowItem } from "../types/clean";
import { CleanToolbar } from "./clean/CleanToolbar";
import { DuplicateGroupList } from "./clean/DuplicateGroupList";
import { FileRow } from "./clean/FileRow";
import { CompletionEmptyState, ScanningEmptyState } from "./shared/EmptyState";

export type { CleanCategoryChip, CleanFilter, CleanSort } from "../types/clean";

interface CleanListProps {
  candidates: JunkCandidate[];
  largestFiles: FileEntry[];
  duplicateGroups: DuplicateGroup[];
  totalFolderSize: number;
  isSystemCaches: boolean;
  canOrganize?: boolean;
  scanning?: boolean;
  scanStatusText?: string;
  filter: CleanFilter;
  onChangeFilter: (f: CleanFilter) => void;
  categoryChips: CleanCategoryChip[];
  categoryChip: string | null;
  onChangeCategoryChip: (key: string | null) => void;
  cutoffDays: number;
  selectedPaths: Set<string>;
  onTogglePath: (path: string) => void;
  onToggleRange: (paths: string[], select: boolean) => void;
  onSwitchDuplicateKeep: (oldKeepPath: string, newKeepPath: string) => void;
  onSelectMany: (paths: string[]) => void;
  onClearSelection: () => void;
  onQuickLook: (path: string) => void;
  onRevealInFinder: (path: string) => void;
  onProtect: (path: string, name: string) => void;
  onResetCutoff: () => void;
  onSwitchOrganize: () => void;
  locale: Locale;
  t: Messages;
}

const PAGE_SIZE = 48;

export const CleanList: React.FC<CleanListProps> = memo(({
  candidates,
  largestFiles,
  duplicateGroups,
  totalFolderSize,
  isSystemCaches,
  canOrganize = !isSystemCaches,
  scanning = false,
  scanStatusText = "",
  filter,
  onChangeFilter,
  categoryChips,
  categoryChip,
  onChangeCategoryChip,
  cutoffDays,
  selectedPaths,
  onTogglePath,
  onToggleRange,
  onSwitchDuplicateKeep,
  onSelectMany,
  onClearSelection,
  onQuickLook,
  onRevealInFinder,
  onProtect,
  onResetCutoff,
  onSwitchOrganize,
  locale,
  t,
}) => {
  const [sortBy, setSortBy] = useState<CleanSort>("size");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedPaths, setExpandedPaths] = useState<Set<string>>(() => new Set());
  const [keepOverrides, setKeepOverrides] = useState<Record<string, string>>({});
  const [renderLimit, setRenderLimit] = useState<number>(PAGE_SIZE);
  const hoveredFileRef = useRef<string | null>(null);
  const lastClickedPathRef = useRef<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const inlineSearchInputRef = useRef<HTMLInputElement | null>(null);
  const deferredCutoff = useDeferredValue(cutoffDays);
  const deferredQuery = useDeferredValue(searchQuery.trim().toLowerCase());

  useEffect(() => {
    setKeepOverrides({});
  }, [duplicateGroups]);

  const visibleDupGroups = useMemo(() => {
    const active = duplicateGroups.filter((g) => g.files.length >= 2);
    if (!deferredQuery) return active;
    return active.filter((g) =>
      g.files.some(
        (f) =>
          f.name.toLowerCase().includes(deferredQuery) ||
          f.relPath.toLowerCase().includes(deferredQuery),
      ),
    );
  }, [duplicateGroups, deferredQuery]);

  const getKeptPathForGroup = (g: DuplicateGroup): string => {
    const override = keepOverrides[g.hash];
    if (override && g.files.some((f) => f.path === override)) return override;
    const rec = g.files.find((f) => f.recommend === "keep");
    return rec ? rec.path : (g.files[0]?.path ?? "");
  };

  // Finder-style Space shortcut for Quick Look + Cmd/Ctrl+F for instant search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        if (inlineSearchInputRef.current && inlineSearchInputRef.current.offsetParent !== null) {
          inlineSearchInputRef.current.focus();
          inlineSearchInputRef.current.select();
        } else {
          setSearchOpen(true);
          requestAnimationFrame(() => searchInputRef.current?.focus());
        }
        return;
      }
      if (e.code !== "Space") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "BUTTON" || tag === "SELECT") return;
      if (hoveredFileRef.current) {
        e.preventDefault();
        onQuickLook(hoveredFileRef.current);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onQuickLook]);

  useEffect(() => {
    setRenderLimit(PAGE_SIZE);
  }, [deferredCutoff, filter, categoryChip, deferredQuery, sortBy]);

  // Unified filtered & sorted list
  const visible = useMemo<UnifiedRowItem[]>(() => {
    let items: UnifiedRowItem[];

    if (filter === "large") {
      const denom = Math.max(1, totalFolderSize);
      items = largestFiles
        .filter((f) => f.ageDaysModified >= deferredCutoff)
        .map((f) => ({
          path: f.path,
          relPath: f.relPath,
          name: f.name,
          size: f.size,
          isDir: f.isDir,
          category: f.typeGroup || "other",
          safety: "large" as const,
          createdAt: f.createdAt,
          modifiedAt: f.modifiedAt,
          accessedAt: f.accessedAt,
          ageDaysCreated: f.ageDaysCreated,
          ageDaysModified: f.ageDaysModified,
          ageDaysAccessed: f.ageDaysAccessed,
          sharePct: (f.size / denom) * 100,
        }));
    } else {
      items = candidates
        .filter((c) => {
          if (c.ageDaysModified < deferredCutoff) return false;
          if (filter === "safe" && c.safety !== "safe") return false;
          if (filter === "dup" && c.category !== "duplicate") return false;
          if (categoryChip === "__review__") {
            if (c.safety === "safe") return false;
          } else if (categoryChip) {
            if (c.category !== categoryChip || (filter === "all" && c.safety !== "safe")) {
              return false;
            }
          }
          return true;
        })
        .map((c) => ({
          path: c.path,
          relPath: c.relPath,
          name: c.name,
          size: c.size,
          isDir: c.isDir,
          category: c.category,
          safety: c.safety === "safe" ? ("safe" as const) : ("review" as const),
          createdAt: c.createdAt,
          modifiedAt: c.modifiedAt,
          accessedAt: c.accessedAt,
          ageDaysCreated: c.ageDaysCreated,
          ageDaysModified: c.ageDaysModified,
          ageDaysAccessed: c.ageDaysAccessed,
          relatedKeepPath: c.relatedKeepPath,
        }));
    }

    if (deferredQuery) {
      items = items.filter(
        (it) =>
          it.name.toLowerCase().includes(deferredQuery) ||
          it.relPath.toLowerCase().includes(deferredQuery),
      );
    }

    items.sort((a, b) => {
      if (sortBy === "oldest") {
        if (b.ageDaysModified !== a.ageDaysModified) {
          return b.ageDaysModified - a.ageDaysModified;
        }
        return b.size - a.size;
      }
      if (filter !== "large" && a.safety !== b.safety) {
        return a.safety === "safe" ? -1 : 1;
      }
      return b.size - a.size;
    });

    return items;
  }, [candidates, largestFiles, totalFolderSize, deferredCutoff, filter, categoryChip, deferredQuery, sortBy]);

  const renderedSlice = useMemo(
    () => visible.slice(0, renderLimit),
    [visible, renderLimit],
  );

  const handleScroll = (e: React.UIEvent<HTMLElement>) => {
    const el = e.currentTarget;
    if (
      renderLimit < visible.length &&
      el.scrollTop + el.clientHeight >= el.scrollHeight - 140
    ) {
      setRenderLimit((prev) => Math.min(visible.length, prev + PAGE_SIZE));
    }
  };

  // Smart Select: in junk tabs, only selects SAFE items; in grouped dup tab, selects non-kept copies
  const smartSelectablePaths = useMemo(() => {
    if (filter === "dup" && visibleDupGroups.length > 0) {
      const out: string[] = [];
      for (const g of visibleDupGroups) {
        const keepPath = getKeptPathForGroup(g);
        for (const f of g.files) {
          if (f.path !== keepPath) out.push(f.path);
        }
      }
      return out;
    }
    if (filter === "large") {
      return deferredQuery ? visible.map((v) => v.path) : [];
    }
    return visible.filter((v) => v.safety === "safe").map((v) => v.path);
  }, [filter, visible, visibleDupGroups, keepOverrides, deferredQuery]);

  const allSmartSelected =
    smartSelectablePaths.length > 0 &&
    smartSelectablePaths.every((p) => selectedPaths.has(p));

  // Cmd/Ctrl+A selects all smart-selectable (safe) items when not typing in an input
  useEffect(() => {
    const onSelectAllKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a") {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        if (smartSelectablePaths.length === 0) return;
        e.preventDefault();
        if (allSmartSelected) {
          onClearSelection();
        } else {
          onSelectMany(smartSelectablePaths);
        }
      }
    };
    window.addEventListener("keydown", onSelectAllKey);
    return () => window.removeEventListener("keydown", onSelectAllKey);
  }, [smartSelectablePaths, allSmartSelected, onSelectMany, onClearSelection]);

  const filterOptions: Array<{ key: CleanFilter; label: string }> = [
    { key: "all", label: t.all },
    { key: "safe", label: t.safe },
    { key: "large", label: t.largeFiles },
    ...(isSystemCaches ? [] : [{ key: "dup" as const, label: t.dupes }]),
  ];

  const handleHoverPath = (p: string | null) => {
    hoveredFileRef.current = p;
  };

  return (
    <main className="d-list-pane flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
      <CleanToolbar
        filterOptions={filterOptions}
        filter={filter}
        onChangeFilter={onChangeFilter}
        searchQuery={searchQuery}
        onChangeSearchQuery={setSearchQuery}
        searchOpen={searchOpen}
        onToggleSearchOpen={() => {
          setSearchOpen((prev) => {
            const next = !prev;
            if (next) {
              requestAnimationFrame(() => searchInputRef.current?.focus());
            } else {
              setSearchQuery("");
            }
            return next;
          });
        }}
        onCloseSearch={() => {
          setSearchQuery("");
          setSearchOpen(false);
        }}
        inlineSearchInputRef={inlineSearchInputRef}
        searchInputRef={searchInputRef}
        sortBy={sortBy}
        onToggleSort={() => setSortBy((prev) => (prev === "size" ? "oldest" : "size"))}
        selectedCount={selectedPaths.size}
        smartSelectableCount={smartSelectablePaths.length}
        allSmartSelected={allSmartSelected}
        hasActiveQuery={Boolean(deferredQuery)}
        onSmartSelectAction={() => {
          if (allSmartSelected || (filter === "large" && !deferredQuery && selectedPaths.size > 0)) {
            onClearSelection();
          } else if (smartSelectablePaths.length > 0) {
            onSelectMany(smartSelectablePaths);
          }
        }}
        categoryChips={categoryChips}
        categoryChip={categoryChip}
        onChangeCategoryChip={onChangeCategoryChip}
        t={t}
      />

      {/* Independently Scrollable File List */}
      <div
        onScroll={handleScroll}
        className="d-scroll flex-1 min-h-0 px-2.5 py-1.5 flex flex-col gap-0.5"
      >
        {filter === "dup" && duplicateGroups.length > 0 ? (
          <DuplicateGroupList
            duplicateGroups={duplicateGroups}
            visibleDupGroups={visibleDupGroups}
            renderLimit={renderLimit}
            selectedPaths={selectedPaths}
            getKeptPathForGroup={getKeptPathForGroup}
            onSetKeepOverride={(hash, oldKeepPath, newKeepPath) => {
              setKeepOverrides((prev) => ({ ...prev, [hash]: newKeepPath }));
              onSwitchDuplicateKeep(oldKeepPath, newKeepPath);
            }}
            onTogglePath={onTogglePath}
            onHoverPath={handleHoverPath}
            onQuickLook={onQuickLook}
            onRevealInFinder={onRevealInFinder}
            scanning={scanning}
            scanStatusText={scanStatusText}
            locale={locale}
            t={t}
          />
        ) : visible.length === 0 ? (
          scanning ? (
            <ScanningEmptyState label={scanStatusText || t.hashingStatus} />
          ) : (
            <CompletionEmptyState title={t.clearTitle} subtitle={t.clearSub(cutoffDays)}>
              <div className="flex items-center justify-center flex-wrap gap-2 mt-1.5">
                {cutoffDays > 0 && (
                  <button
                    type="button"
                    className="d-btn d-btn-secondary"
                    onClick={onResetCutoff}
                  >
                    {t.clearResetWheel}
                  </button>
                )}
                {filter !== "large" && largestFiles.length > 0 && (
                  <button
                    type="button"
                    className="d-btn d-btn-primary"
                    onClick={() => onChangeFilter("large")}
                  >
                    {t.clearGoLarge}
                  </button>
                )}
                {canOrganize && (filter === "large" || largestFiles.length === 0) && (
                  <button
                    type="button"
                    className="d-btn d-btn-primary"
                    onClick={onSwitchOrganize}
                  >
                    {t.clearGoOrg}
                  </button>
                )}
              </div>
            </CompletionEmptyState>
          )
        ) : (
          renderedSlice.map((item) => (
            <FileRow
              key={item.path}
              item={item}
              checked={selectedPaths.has(item.path)}
              expanded={expandedPaths.has(item.path)}
              onHoverPath={handleHoverPath}
              onToggleExpand={() =>
                setExpandedPaths((prev) => {
                  const next = new Set(prev);
                  if (next.has(item.path)) next.delete(item.path);
                  else next.add(item.path);
                  return next;
                })
              }
              onToggleCheck={(shiftKey) => {
                if (shiftKey && lastClickedPathRef.current) {
                  const startIdx = visible.findIndex((v) => v.path === lastClickedPathRef.current);
                  const endIdx = visible.findIndex((v) => v.path === item.path);
                  if (startIdx >= 0 && endIdx >= 0) {
                    const [lo, hi] = startIdx <= endIdx ? [startIdx, endIdx] : [endIdx, startIdx];
                    const rangePaths = visible.slice(lo, hi + 1).map((v) => v.path);
                    const shouldSelect = !selectedPaths.has(item.path);
                    onToggleRange(rangePaths, shouldSelect);
                    lastClickedPathRef.current = item.path;
                    return;
                  }
                }
                lastClickedPathRef.current = item.path;
                onTogglePath(item.path);
              }}
              onQuickLook={() => onQuickLook(item.path)}
              onRevealInFinder={() => onRevealInFinder(item.path)}
              onProtect={() => onProtect(item.path, item.name)}
              locale={locale}
              t={t}
            />
          ))
        )}
      </div>
    </main>
  );
});
