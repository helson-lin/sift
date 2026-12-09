import React, { memo, useEffect, useMemo, useState } from "react";
import { Check, ChevronRight } from "lucide-react";
import type { Locale, Messages } from "../../i18n";
import type { UnifiedRowItem } from "../../types/clean";
import { formatBytes, formatShortDate } from "../../utils/format";
import { getCachedThumbnail, isImagePath, loadThumbnail } from "../../utils/thumbnails";
import { FileActionButtons } from "../shared/FileActionButtons";
import { formatContextPath, getImportanceBadge, renderItemIcon } from "./fileRowUtils";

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

export const FileRow: React.FC<FileRowProps> = memo(({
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
    canThumb ? getCachedThumbnail(item.path) ?? "" : "",
  );

  useEffect(() => {
    if (!canThumb) return;
    const cached = getCachedThumbnail(item.path);
    if (cached !== undefined) {
      setThumb(cached);
      return;
    }
    let cancelled = false;
    void loadThumbnail(item.path).then((uri) => {
      if (cancelled) return;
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
            <FileActionButtons
              showQuickLook={!item.isDir}
              onQuickLook={onQuickLook}
              onReveal={onRevealInFinder}
              onProtect={onProtect}
              t={t}
            />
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
                <FileActionButtons
                  variant="sub"
                  showQuickLook={!item.isDir}
                  tabIndex={expanded ? 0 : -1}
                  onQuickLook={onQuickLook}
                  onReveal={onRevealInFinder}
                  onProtect={onProtect}
                  t={t}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
