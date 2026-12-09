import React, { useEffect, useState } from "react";
import { Check, ChevronRight, Copy } from "lucide-react";
import type { DuplicateGroup } from "../../mygo";
import type { Locale, Messages } from "../../i18n";
import { formatBytes, formatShortDate } from "../../utils/format";
import { CompletionEmptyState, ScanningEmptyState } from "../shared/EmptyState";
import { FileActionButtons } from "../shared/FileActionButtons";

interface DuplicateGroupListProps {
  duplicateGroups: DuplicateGroup[];
  visibleDupGroups: DuplicateGroup[];
  renderLimit: number;
  selectedPaths: Set<string>;
  getKeptPathForGroup: (g: DuplicateGroup) => string;
  onSetKeepOverride: (hash: string, oldKeepPath: string, newKeepPath: string) => void;
  onTogglePath: (path: string) => void;
  onHoverPath: (path: string | null) => void;
  onQuickLook: (path: string) => void;
  onRevealInFinder: (path: string) => void;
  scanning: boolean;
  scanStatusText: string;
  locale: Locale;
  t: Messages;
}

export const DuplicateGroupList: React.FC<DuplicateGroupListProps> = ({
  duplicateGroups,
  visibleDupGroups,
  renderLimit,
  selectedPaths,
  getKeptPathForGroup,
  onSetKeepOverride,
  onTogglePath,
  onHoverPath,
  onQuickLook,
  onRevealInFinder,
  scanning,
  scanStatusText,
  locale,
  t,
}) => {
  const [expandedDupGroups, setExpandedDupGroups] = useState<Set<string>>(() => new Set());

  // Default expand first duplicate group when entering dup view or receiving new groups
  useEffect(() => {
    const firstHash = duplicateGroups[0]?.hash;
    setExpandedDupGroups(firstHash ? new Set([firstHash]) : new Set());
  }, [duplicateGroups]);

  if (visibleDupGroups.length === 0) {
    return scanning ? (
      <ScanningEmptyState label={scanStatusText || t.hashingStatus} />
    ) : (
      <CompletionEmptyState title={t.clearTitle} animated={false} />
    );
  }

  return (
    <>
      {visibleDupGroups.slice(0, renderLimit).map((grp) => {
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
                            onMouseEnter={() => onHoverPath(f.path)}
                            onMouseLeave={() => onHoverPath(null)}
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
                                  onClick={() => onSetKeepOverride(grp.hash, keepPath, f.path)}
                                  className="h-[20px] px-1.5 rounded-[5px] text-[10px] font-medium border-none cursor-pointer opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
                                  style={{
                                    background: "var(--surface-muted)",
                                    color: "var(--ink-2)",
                                  }}
                                >
                                  {t.dupKeepThis}
                                </button>
                              )}
                              <FileActionButtons
                                compact
                                tabIndex={exp ? 0 : -1}
                                itemName={f.name}
                                onQuickLook={() => onQuickLook(f.path)}
                                onReveal={() => onRevealInFinder(f.path)}
                                t={t}
                              />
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
      })}
    </>
  );
};
