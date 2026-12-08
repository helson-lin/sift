import React, { memo, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowDownWideNarrow,
  Check,
  ChevronRight,
  Clock,
  Copy,
  Disc,
  ExternalLink,
  Eye,
  File,
  Film,
  Folder,
  HardDrive,
  Search,
  Shield,
  X,
} from "lucide-react";
import { Sift, type DuplicateGroup, type FileEntry, type JunkCandidate } from "../mygo";
import type { Locale, Messages } from "../i18n";
import { folderBaseName, formatBytes, formatShortDate } from "../utils/format";
import { isWindowsPlatform } from "./WindowControls";

export type CleanFilter = "all" | "safe" | "large" | "dup";
export type CleanSort = "size" | "oldest";

export interface CleanCategoryChip {
  key: string;
  bytes: number;
  count: number;
  isReview?: boolean;
}

interface CleanListProps {
  candidates: JunkCandidate[];
  largestFiles: FileEntry[];
  duplicateGroups: DuplicateGroup[];
  totalFolderSize: number;
  isSystemCaches: boolean;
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

interface UnifiedRowItem {
  path: string;
  relPath: string;
  name: string;
  size: number;
  isDir: boolean;
  category: string;
  safety: "safe" | "review" | "large";
  createdAt: string;
  modifiedAt: string;
  accessedAt: string;
  ageDaysCreated: number;
  ageDaysModified: number;
  ageDaysAccessed: number;
  relatedKeepPath?: string;
  sharePct?: number; // 0..100 for Large Files view
}

const thumbMemoryCache = new Map<string, string>();

function isImagePath(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith(".png") ||
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".gif")
  );
}

function renderItemIcon(item: UnifiedRowItem) {
  if (item.category === "duplicate") return <Copy size={13} strokeWidth={1.75} />;
  if (item.category === "installer") return <Disc size={13} strokeWidth={1.75} />;
  if (item.category === "old_screenshot") return <Film size={13} strokeWidth={1.75} />;
  if (item.category === "app_cache" || item.category === "dev_cache") {
    return <HardDrive size={13} strokeWidth={1.75} />;
  }
  if (item.isDir) return <Folder size={13} strokeWidth={1.75} />;
  const lower = item.name.toLowerCase();
  if (
    lower.endsWith(".zip") ||
    lower.endsWith(".tar") ||
    lower.endsWith(".gz") ||
    lower.endsWith(".rar") ||
    lower.endsWith(".7z")
  ) {
    return <Archive size={13} strokeWidth={1.75} />;
  }
  if (lower.endsWith(".mp4") || lower.endsWith(".mov") || lower.endsWith(".mkv")) {
    return <Film size={13} strokeWidth={1.75} />;
  }
  return <File size={13} strokeWidth={1.75} />;
}

function getImportanceBadge(item: UnifiedRowItem, t: Messages): {
  label: string;
  tone: "emerald" | "amber" | "neutral";
} | null {
  if (item.safety === "large") {
    return null;
  }
  if (item.safety !== "safe") {
    return { label: t.badgeCheck, tone: "amber" };
  }
  if (item.category === "build_cache" || item.category === "dev_cache" || item.category === "app_cache") {
    return { label: t.badgeRebuildable, tone: "emerald" };
  }
  if (item.category === "duplicate") {
    return { label: t.badgeHasCopy, tone: "emerald" };
  }
  return { label: t.badgeSafe, tone: "emerald" };
}

function formatContextPath(item: UnifiedRowItem, t: Messages): string {
  if (item.category === "duplicate" && item.relatedKeepPath) {
    const parts = item.relatedKeepPath.split(/[/\\]/).filter(Boolean);
    const shortKeep =
      parts.length >= 2
        ? `${parts[parts.length - 2]}/${parts[parts.length - 1]}`
        : folderBaseName(item.relatedKeepPath);
    return `${t.keptPrefix}: ${shortKeep}`;
  }
  if (item.safety === "large" && item.sharePct !== undefined && item.sharePct >= 0.5) {
    const pctStr = item.sharePct >= 10 ? `${Math.round(item.sharePct)}%` : `${item.sharePct.toFixed(1)}%`;
    return t.largeFileShare(pctStr);
  }
  if (item.relPath.includes("/") || item.relPath.includes("\\")) {
    const parts = item.relPath.split(/[/\\]/).filter(Boolean);
    if (parts.length >= 3) {
      return `${parts[parts.length - 3]}/${parts[parts.length - 2]}`;
    }
    if (parts.length === 2) {
      return parts[0] ?? "";
    }
  }
  return t.categories[item.category] ?? item.relPath;
}

interface FileRowProps {
  item: UnifiedRowItem;
  checked: boolean;
  expanded: boolean;
  onHoverPath: (path: string | null) => void;
  onToggleExpand: () => void;
  onToggleCheck: (shiftKey?: boolean) => void;
  onQuickLook: () => void;
  onRevealInFinder: () => void;
  onProtect: () => void;
  locale: Locale;
  t: Messages;
}

const FileRow: React.FC<FileRowProps> = memo(({
  item,
  checked,
  expanded,
  onHoverPath,
  onToggleExpand,
  onToggleCheck,
  onQuickLook,
  onRevealInFinder,
  onProtect,
  locale,
  t,
}) => {
  const canThumb = !item.isDir && isImagePath(item.name);
  const [thumb, setThumb] = useState<string>(() =>
    canThumb ? thumbMemoryCache.get(item.path) ?? "" : "",
  );

  useEffect(() => {
    if (!canThumb) return;
    if (thumbMemoryCache.has(item.path)) {
      setThumb(thumbMemoryCache.get(item.path) ?? "");
      return;
    }
    let cancelled = false;
    void Sift.getThumbnail(item.path).then((uri) => {
      if (cancelled) return;
      thumbMemoryCache.set(item.path, uri);
      if (uri) setThumb(uri);
    });
    return () => {
      cancelled = true;
    };
  }, [canThumb, item.path]);

  const badge = getImportanceBadge(item, t);
  const contextLine = useMemo(() => formatContextPath(item, t), [item, t]);

  return (
    <div className="d-row-shell relative rounded-[10px] shrink-0">
      <div
        className="group rounded-[10px] transition-[background-color,border-color] duration-150"
        style={{
          background: expanded ? "var(--surface)" : "var(--win-bg)",
          border: expanded ? "1px solid var(--line-ctrl)" : "1px solid transparent",
        }}
      >
        <div
          role="button"
          tabIndex={0}
          aria-pressed={checked}
          onClick={(e) => onToggleCheck(e.shiftKey)}
          onMouseEnter={() => onHoverPath(item.isDir ? null : item.path)}
          onMouseLeave={() => onHoverPath(null)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              onToggleCheck(e.shiftKey);
            } else if (e.key === " " && !item.isDir) {
              e.preventDefault();
              onQuickLook();
            }
          }}
          className="flex items-center gap-2.5 pl-2.5 pr-1.5 py-2 cursor-pointer hover:bg-[var(--surface)] rounded-[10px]"
        >
          <span aria-hidden="true" className={`d-chk ${checked ? "on" : ""}`}>
            {checked && <Check size={11} strokeWidth={2.75} />}
          </span>

          {/* Real Image Thumbnail OR Clean Semantic File Icon */}
          {thumb ? (
            <img
              src={thumb}
              alt=""
              className="w-[26px] h-[26px] rounded-[6px] object-cover shrink-0"
              style={{ border: "1px solid var(--line-ctrl)" }}
            />
          ) : (
            <span
              className="w-[26px] h-[26px] rounded-[6px] inline-flex items-center justify-center shrink-0"
              style={
                badge?.tone === "amber"
                  ? {
                      background: "var(--amber-soft)",
                      color: "var(--amber)",
                    }
                  : {
                      background: "var(--surface-muted)",
                      color: "var(--ink-1)",
                      border: "1px solid var(--line-subtle)",
                    }
              }
            >
              {renderItemIcon(item)}
            </span>
          )}

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className="text-[12.5px] font-semibold truncate"
                style={{ color: "var(--ink-1)" }}
                title={item.relPath}
              >
                {item.name}
              </span>
              {badge && (
                <span
                  className="inline-flex items-center px-1.5 py-[1px] rounded-[4px] text-[10px] font-semibold shrink-0 leading-[15px]"
                  style={
                    badge.tone === "amber"
                      ? {
                          background: "var(--amber-soft)",
                          color: "var(--amber)",
                        }
                      : {
                          background: "var(--emerald-soft)",
                          color: "var(--emerald)",
                        }
                  }
                >
                  {badge.label}
                </span>
              )}
            </div>
            <div
              className="text-[11px] tabular truncate mt-0.5"
              style={{ color: "var(--ink-3)" }}
              title={item.relPath}
            >
              <span>{contextLine}</span>
              <span className="d-list-narrow-only">
                {" "}
                · {t.daysIdle(item.ageDaysModified)}
              </span>
            </div>
            {/* Whisper-subtle space share bar for Large Files view */}
            {item.safety === "large" && item.sharePct !== undefined && item.sharePct > 0 && (
              <div
                className="mt-1 h-[2.5px] w-full rounded-full overflow-hidden"
                style={{ background: "var(--surface-muted)" }}
              >
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(2, Math.min(100, item.sharePct))}%`,
                    background: "var(--emerald)",
                    opacity: 0.72,
                  }}
                />
              </div>
            )}
          </div>

          {/* Wide-pane dedicated idle-age column (eliminates empty horizontal chasm) */}
          <span
            className="d-list-wide-inline items-center justify-end text-[11px] tabular shrink-0 min-w-[68px]"
            style={{ color: "var(--ink-3)" }}
          >
            {t.daysIdle(item.ageDaysModified)}
          </span>

          {/* Desktop Hover & Keyboard Focus Quick Actions (Quick Look + Finder + Whitelist) */}
          <div className="d-row-actions">
            {!item.isDir && (
              <button
                type="button"
                title={`${t.quickLook} (${t.quickLookShortcut})`}
                aria-label={t.quickLook}
                onClick={(e) => {
                  e.stopPropagation();
                  onQuickLook();
                }}
                className="w-[26px] h-[26px] rounded-[6px] inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer transition-colors"
                style={{ color: "var(--ink-2)" }}
              >
                <Eye size={13} strokeWidth={1.8} />
              </button>
            )}
            <button
              type="button"
              title={t.finder}
              aria-label={t.finder}
              onClick={(e) => {
                e.stopPropagation();
                onRevealInFinder();
              }}
              className="w-[26px] h-[26px] rounded-[6px] inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer transition-colors"
              style={{ color: "var(--ink-2)" }}
            >
              <ExternalLink size={12.5} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              title={t.protect}
              aria-label={t.protect}
              onClick={(e) => {
                e.stopPropagation();
                onProtect();
              }}
              className="w-[26px] h-[26px] rounded-[6px] inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--emerald-soft)] hover:text-[var(--emerald)] cursor-pointer transition-colors"
              style={{ color: "var(--ink-2)" }}
            >
              <Shield size={13} strokeWidth={1.8} />
            </button>
          </div>

          <span
            className="d-row-size text-[12px] font-semibold tabular shrink-0"
            style={{ color: "var(--ink-1)" }}
          >
            {formatBytes(item.size)}
          </span>

          <button
            type="button"
            aria-label={t.toggleDetails}
            aria-expanded={expanded}
            onClick={(e) => {
              e.stopPropagation();
              onToggleExpand();
            }}
            className="w-[26px] h-[26px] rounded-[6px] inline-flex items-center justify-center shrink-0 border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer transition-colors"
            style={{ color: expanded ? "var(--ink-1)" : "var(--ink-3)" }}
          >
            <ChevronRight
              size={14}
              strokeWidth={1.9}
              className="transition-transform duration-150"
              style={{ transform: expanded ? "rotate(90deg)" : "rotate(0deg)" }}
            />
          </button>
        </div>

        {/* Clean Single-Layer Hairline Expanded Detail (Smooth Zero-Jitter Accordion) */}
        <div className={`d-collapse ${expanded ? "open" : ""}`} aria-hidden={!expanded}>
          <div className="d-collapse-inner">
            <div
              className="mx-2.5 pt-2.5 pb-2.5 flex flex-col gap-2.5"
              style={{ borderTop: "1px solid var(--line-subtle)" }}
            >
              <div className="grid grid-cols-3 text-[11px] tabular">
                <div className="pr-2 min-w-0">
                  <span className="block text-[10px]" style={{ color: "var(--ink-3)" }}>
                    {t.created}
                  </span>
                  <strong className="block mt-0.5 font-semibold truncate" style={{ color: "var(--ink-1)" }}>
                    {formatShortDate(item.createdAt, locale)}
                  </strong>
                </div>
                <div className="px-2 min-w-0" style={{ borderLeft: "1px solid var(--line-subtle)" }}>
                  <span className="block text-[10px]" style={{ color: "var(--ink-3)" }}>
                    {t.modified}
                  </span>
                  <strong className="block mt-0.5 font-semibold truncate" style={{ color: "var(--ink-1)" }}>
                    {formatShortDate(item.modifiedAt, locale)}
                  </strong>
                </div>
                <div className="pl-2 min-w-0" style={{ borderLeft: "1px solid var(--line-subtle)" }}>
                  <span className="block text-[10px]" style={{ color: "var(--ink-3)" }}>
                    {t.accessed}
                  </span>
                  <strong className="block mt-0.5 font-semibold truncate" style={{ color: "var(--ink-1)" }}>
                    {t.daysAgo(item.ageDaysAccessed)}
                  </strong>
                </div>
              </div>

              <div
                className="font-mono-ui text-[10.5px] truncate"
                style={{ color: "var(--ink-3)" }}
                title={item.path}
              >
                {item.relPath}
              </div>

              {item.safety !== "large" && (
                <div className="text-[11px] leading-[1.45]" style={{ color: "var(--ink-2)" }}>
                  {t.explainCandidate(item)}
                </div>
              )}

              <div className="flex items-center gap-1.5 pt-0.5">
                {!item.isDir && (
                  <button
                    type="button"
                    tabIndex={expanded ? 0 : -1}
                    className="d-btn d-btn-secondary sub"
                    onClick={onQuickLook}
                  >
                    <Eye size={12} strokeWidth={1.75} />
                    <span>{t.quickLook}</span>
                  </button>
                )}
                <button
                  type="button"
                  tabIndex={expanded ? 0 : -1}
                  className="d-btn d-btn-secondary sub"
                  onClick={onRevealInFinder}
                >
                  <ExternalLink size={12} strokeWidth={1.75} />
                  <span>{isWindowsPlatform() ? t.explorer : t.finder}</span>
                </button>
                <button
                  type="button"
                  tabIndex={expanded ? 0 : -1}
                  className="d-btn d-btn-secondary sub"
                  onClick={onProtect}
                >
                  <Shield size={12} strokeWidth={1.75} />
                  <span>{t.protect}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

const PAGE_SIZE = 48;

export const CleanList: React.FC<CleanListProps> = memo(({
  candidates,
  largestFiles,
  duplicateGroups,
  totalFolderSize,
  isSystemCaches,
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
  const [expandedDupGroups, setExpandedDupGroups] = useState<Set<string>>(() => new Set());
  const [keepOverrides, setKeepOverrides] = useState<Record<string, string>>({});
  const [renderLimit, setRenderLimit] = useState<number>(PAGE_SIZE);
  const hoveredFileRef = useRef<string | null>(null);
  const lastClickedPathRef = useRef<string | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const inlineSearchInputRef = useRef<HTMLInputElement | null>(null);
  const deferredCutoff = useDeferredValue(cutoffDays);
  const deferredQuery = useDeferredValue(searchQuery.trim().toLowerCase());

  // Default expand first duplicate group when entering dup view or receiving new groups
  useEffect(() => {
    const firstHash = duplicateGroups[0]?.hash;
    setExpandedDupGroups(firstHash ? new Set([firstHash]) : new Set());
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
  }, [deferredCutoff, filter, categoryChip, deferredQuery, sortBy, candidates, largestFiles]);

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
      {/* Pinned Filter, Search, Sort & Category Bar (never scrolls away) */}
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
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    setSearchQuery("");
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
                  onClick={() => setSearchQuery("")}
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
              onClick={() => {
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
              onClick={() => setSortBy((prev) => (prev === "size" ? "oldest" : "size"))}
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

            {(selectedPaths.size > 0 || smartSelectablePaths.length > 0) && (
              <button
                type="button"
                className="d-btn d-btn-ghost sub"
                style={
                  !allSmartSelected && smartSelectablePaths.length > 0 && filter !== "large"
                    ? { color: "var(--emerald)", fontWeight: 600 }
                    : undefined
                }
                onClick={() => {
                  if (allSmartSelected || (filter === "large" && !deferredQuery && selectedPaths.size > 0)) {
                    onClearSelection();
                  } else if (smartSelectablePaths.length > 0) {
                    onSelectMany(smartSelectablePaths);
                  }
                }}
              >
                {allSmartSelected || (filter === "large" && !deferredQuery && selectedPaths.size > 0)
                  ? t.clearSel
                  : filter === "large"
                    ? t.selectAll
                    : t.selectSafe(smartSelectablePaths.length)}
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
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setSearchQuery("");
                  setSearchOpen(false);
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
                onClick={() => setSearchQuery("")}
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
                      ? "1px solid transparent"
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

      {/* Independently Scrollable File List */}
      <div
        onScroll={handleScroll}
        className="d-scroll flex-1 min-h-0 px-2.5 py-1.5 flex flex-col gap-0.5"
      >

      {/* Grouped Duplicate View when on Dup tab */}
      {filter === "dup" && duplicateGroups.length > 0 ? (
        visibleDupGroups.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center text-center px-5 py-7 gap-2.5">
            <div
              className="w-11 h-11 rounded-full inline-flex items-center justify-center"
              style={{ background: "var(--emerald-soft)", color: "var(--emerald)" }}
            >
              <Check size={20} strokeWidth={2.2} />
            </div>
            <div className="text-[15px] font-semibold tracking-[-0.015em]" style={{ color: "var(--ink-1)" }}>
              {t.clearTitle}
            </div>
          </div>
        ) : (
          visibleDupGroups.slice(0, renderLimit).map((grp) => {
            const exp = expandedDupGroups.has(grp.hash);
            const keepPath = getKeptPathForGroup(grp);
            const repFile = grp.files.find((f) => f.path === keepPath) ?? grp.files[0];
            return (
              <div key={grp.hash} className="d-row-shell relative rounded-[10px] overflow-hidden shrink-0">
                <div
                  className="rounded-[10px] transition-[background-color,border-color] duration-150"
                  style={{
                    background: exp ? "var(--surface)" : "var(--win-bg)",
                    border: exp ? "1px solid var(--line-ctrl)" : "1px solid transparent",
                  }}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={exp}
                    onClick={() =>
                      setExpandedDupGroups((prev) => {
                        const next = new Set(prev);
                        if (next.has(grp.hash)) next.delete(grp.hash);
                        else next.add(grp.hash);
                        return next;
                      })
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setExpandedDupGroups((prev) => {
                          const next = new Set(prev);
                          if (next.has(grp.hash)) next.delete(grp.hash);
                          else next.add(grp.hash);
                          return next;
                        });
                      }
                    }}
                    className="flex items-center gap-2.5 px-2.5 py-2 cursor-pointer hover:bg-[var(--surface)] rounded-[10px]"
                  >
                    <span
                      className="w-[26px] h-[26px] rounded-[6px] inline-flex items-center justify-center shrink-0"
                      style={{
                        background: "var(--surface-muted)",
                        border: "1px solid var(--line-subtle)",
                        color: "var(--ink-1)",
                      }}
                    >
                      <Copy size={13} strokeWidth={1.75} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[12.5px] font-semibold truncate" style={{ color: "var(--ink-1)" }}>
                        {repFile?.name ?? grp.hash.slice(0, 12)}
                      </div>
                      <div className="text-[11px] tabular truncate" style={{ color: "var(--ink-3)" }}>
                        {t.dupGroupMeta(grp.files.length, formatBytes(grp.reclaimable))}
                      </div>
                    </div>
                    <span className="text-[12px] font-semibold tabular shrink-0" style={{ color: "var(--ink-1)" }}>
                      {formatBytes(grp.size)}
                    </span>
                    <ChevronRight
                      size={13}
                      strokeWidth={1.8}
                      className="shrink-0 transition-transform duration-200"
                      style={{
                        color: exp ? "var(--ink-2)" : "var(--ink-3)",
                        transform: exp ? "rotate(90deg)" : "rotate(0deg)",
                      }}
                    />
                  </div>

                  <div className={`d-collapse ${exp ? "open" : ""}`} aria-hidden={!exp}>
                    <div className="d-collapse-inner">
                      <div className="pb-2">
                        <div
                          className="ml-[21px] mr-2.5 pl-[16px] pt-1 pb-0.5 flex flex-col gap-1"
                          style={{ borderLeft: "1px solid var(--line-ctrl)" }}
                        >
                          {grp.files.map((f) => {
                            const isKept = f.path === keepPath;
                            const isChecked = !isKept && selectedPaths.has(f.path);
                            return (
                              <div
                                key={f.path}
                                onMouseEnter={() => handleHoverPath(f.path)}
                                onMouseLeave={() => handleHoverPath(null)}
                                className="group flex items-center gap-2 min-h-[30px] px-1.5 py-1 rounded-[6px] text-[12px] hover:bg-[var(--surface-hover)]"
                              >
                                {isKept ? (
                                  <span
                                    className="inline-flex items-center px-1.5 py-[1px] rounded-[4px] text-[10px] font-semibold shrink-0"
                                    style={{
                                      background: "var(--emerald-soft)",
                                      color: "var(--emerald)",
                                    }}
                                  >
                                    {t.dupKeep}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={isChecked}
                                    aria-label={f.relPath}
                                    tabIndex={exp ? 0 : -1}
                                    onClick={() => onTogglePath(f.path)}
                                    className={`d-chk shrink-0 ${isChecked ? "on" : ""}`}
                                  >
                                    {isChecked && <Check size={11} strokeWidth={2.75} />}
                                  </button>
                                )}

                                <div
                                  className="flex-1 min-w-0 cursor-pointer"
                                  onClick={() => {
                                    if (!isKept) onTogglePath(f.path);
                                  }}
                                >
                                  <div
                                    className="text-[11.5px] font-medium truncate"
                                    style={{ color: "var(--ink-1)" }}
                                    title={f.relPath}
                                  >
                                    {f.relPath}
                                  </div>
                                  <div className="text-[10px] tabular" style={{ color: "var(--ink-3)" }}>
                                    {formatShortDate(f.modifiedAt, locale)}
                                  </div>
                                </div>

                                <span className="inline-flex items-center gap-1 shrink-0">
                                  {!isKept && (
                                    <button
                                      type="button"
                                      tabIndex={exp ? 0 : -1}
                                      onClick={() => {
                                        setKeepOverrides((prev) => ({ ...prev, [grp.hash]: f.path }));
                                        onSwitchDuplicateKeep(keepPath, f.path);
                                      }}
                                      className="h-[20px] px-1.5 rounded-[5px] text-[10px] font-medium border-none cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                                      style={{
                                        background: "var(--surface-muted)",
                                        color: "var(--ink-2)",
                                      }}
                                    >
                                      {t.dupKeepThis}
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    tabIndex={exp ? 0 : -1}
                                    aria-label={`${t.quickLook}: ${f.name}`}
                                    title={t.quickLook}
                                    onClick={() => onQuickLook(f.path)}
                                    className="w-5 h-5 rounded-[5px] inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                                    style={{ color: "var(--ink-2)" }}
                                  >
                                    <Eye size={11.5} strokeWidth={1.85} />
                                  </button>
                                  <button
                                    type="button"
                                    tabIndex={exp ? 0 : -1}
                                    aria-label={`${t.finder}: ${f.name}`}
                                    title={t.finder}
                                    onClick={() => onRevealInFinder(f.path)}
                                    className="w-5 h-5 rounded-[5px] inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                                    style={{ color: "var(--ink-2)" }}
                                  >
                                    <ExternalLink size={11.5} strokeWidth={1.85} />
                                  </button>
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )
      ) : visible.length === 0 ? (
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
            {!isSystemCaches && (filter === "large" || largestFiles.length === 0) && (
              <button
                type="button"
                className="d-btn d-btn-primary"
                onClick={onSwitchOrganize}
              >
                {t.clearGoOrg}
              </button>
            )}
          </div>
        </div>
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
