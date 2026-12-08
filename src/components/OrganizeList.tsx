import React, { useEffect, useMemo, useState } from "react";
import { Check, ChevronRight, ExternalLink, Eye, Folder, Minus, RotateCcw } from "lucide-react";
import type { OrganizeAction, OrganizePlan, UndoStatus } from "../mygo";
import type { Messages } from "../i18n";
import { folderBaseName, formatBytes } from "../utils/format";
import { isWindowsPlatform } from "./WindowControls";

interface OrganizeListProps {
  plan: OrganizePlan | null;
  loading: boolean;
  excludedPaths: Set<string>;
  onToggleExclude: (sourcePath: string) => void;
  onToggleGroupExclude: (sourcePaths: string[], exclude: boolean) => void;
  onQuickLook: (path: string) => void;
  onRevealInFinder: (path: string) => void;
  undoStatus: UndoStatus | null;
  onUndoLast: () => void;
  busy: boolean;
  t: Messages;
}

const PREVIEW_LIMIT = 5;

export const OrganizeList: React.FC<OrganizeListProps> = ({
  plan,
  loading,
  excludedPaths,
  onToggleExclude,
  onToggleGroupExclude,
  onQuickLook,
  onRevealInFinder,
  undoStatus,
  onUndoLast,
  busy,
  t,
}) => {
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set());
  const [showAllFolders, setShowAllFolders] = useState<Set<string>>(() => new Set());

  // Default expand first group once when a new plan loads
  useEffect(() => {
    const first = plan?.groups[0]?.folderName;
    setExpandedFolders(first ? new Set([first]) : new Set());
    setShowAllFolders(new Set());
  }, [plan?.planId]);

  const actionsByFolder = useMemo(() => {
    const map = new Map<string, OrganizeAction[]>();
    if (!plan) return map;
    for (const act of plan.actions) {
      const list = map.get(act.targetFolder) ?? [];
      list.push(act);
      map.set(act.targetFolder, list);
    }
    return map;
  }, [plan]);

  const toggleFolder = (folderName: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderName)) next.delete(folderName);
      else next.add(folderName);
      return next;
    });
  };

  return (
    <main className="flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
      <div
        className="shrink-0 flex items-center justify-between gap-1.5 px-3.5 py-1.5"
        style={{
          background: "var(--win-bg)",
          borderBottom: "1px solid var(--line-subtle)",
        }}
      >
        <span className="text-[11px]" style={{ color: "var(--ink-2)" }}>
          {t.orgHint}
        </span>
        {undoStatus?.canUndo && (
          <button
            type="button"
            className="d-btn d-btn-ghost sub shrink-0"
            disabled={busy}
            onClick={onUndoLast}
            title={
              undoStatus.rootPath
                ? t.undoDetail(folderBaseName(undoStatus.rootPath), undoStatus.movedCount ?? 0)
                : t.undoLast
            }
            style={{ color: "var(--ink-1)" }}
          >
            <RotateCcw size={12} strokeWidth={1.75} />
            <span className="truncate max-w-[180px]">
              {undoStatus.rootPath
                ? `${t.undoLast} · ${folderBaseName(undoStatus.rootPath)}`
                : t.undoLast}
            </span>
          </button>
        )}
      </div>

      <div className="d-scroll flex-1 min-h-0 px-2.5 py-1.5 flex flex-col gap-0.5">

      {loading ? (
        <div
          className="flex-1 flex items-center justify-center text-[12px]"
          style={{ color: "var(--ink-3)" }}
        >
          …
        </div>
      ) : !plan || plan.groups.length === 0 ? (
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
      ) : (
        plan.groups.map((grp) => {
          const folderActions = actionsByFolder.get(grp.folderName) ?? [];
          const exp = expandedFolders.has(grp.folderName);
          const skippedCount = folderActions.filter((a) =>
            excludedPaths.has(a.sourcePath),
          ).length;
          const activeCount = Math.max(0, grp.fileCount - skippedCount);
          const allSelected = activeCount === grp.fileCount && grp.fileCount > 0;
          const someSelected = activeCount > 0 && activeCount < grp.fileCount;
          const groupPaths = folderActions.map((a) => a.sourcePath);
          const expandedAll = showAllFolders.has(grp.folderName);
          const shownActions = expandedAll
            ? folderActions
            : folderActions.slice(0, PREVIEW_LIMIT);
          const extraCount = Math.max(0, folderActions.length - shownActions.length);

          return (
            <div
              key={grp.folderName}
              className="d-row-shell relative rounded-[10px] overflow-hidden shrink-0"
            >
              <div
                className="rounded-[10px] transition-[background-color,border-color] duration-150"
                style={{
                  background: exp ? "var(--surface)" : "var(--win-bg)",
                  border: exp
                    ? "1px solid var(--line-ctrl)"
                    : "1px solid transparent",
                }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-expanded={exp}
                  onClick={() => toggleFolder(grp.folderName)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      toggleFolder(grp.folderName);
                    }
                  }}
                  className="flex items-center gap-2.5 px-2.5 py-2 cursor-pointer hover:bg-[var(--surface)] rounded-[10px]"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={allSelected ? true : someSelected ? "mixed" : false}
                    aria-label={t.orgToggleGroup(grp.folderName)}
                    title={t.orgToggleGroup(grp.folderName)}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleGroupExclude(groupPaths, allSelected);
                    }}
                    className={`d-chk shrink-0 ${allSelected || someSelected ? "on" : ""}`}
                  >
                    {allSelected ? (
                      <Check size={11} strokeWidth={2.75} />
                    ) : someSelected ? (
                      <Minus size={11} strokeWidth={2.75} />
                    ) : null}
                  </button>

                  <span
                    className="w-[26px] h-[26px] rounded-[6px] inline-flex items-center justify-center shrink-0"
                    style={{
                      background: "var(--surface-muted)",
                      border: "1px solid var(--line-subtle)",
                      color: "var(--ink-1)",
                    }}
                  >
                    <Folder size={13} strokeWidth={1.75} />
                  </span>

                  <div className="flex-1 min-w-0">
                    <div
                      className="text-[12.5px] font-semibold truncate"
                      style={{ color: "var(--ink-1)" }}
                    >
                      {grp.folderName}
                    </div>
                    <div className="text-[11px] tabular" style={{ color: "var(--ink-3)" }}>
                      {t.orgSelectedNote(activeCount, grp.fileCount)}
                    </div>
                  </div>

                  <span
                    className="text-[12px] font-semibold tabular shrink-0"
                    style={{ color: "var(--ink-1)" }}
                  >
                    {formatBytes(grp.totalSize)}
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

                {/* Indented Tree Hierarchy with 1px Vertical Guide Line (Smooth Zero-Jitter Accordion) */}
                <div className={`d-collapse ${exp ? "open" : ""}`} aria-hidden={!exp}>
                  <div className="d-collapse-inner">
                    <div className="pb-2.5">
                      <div
                        className="ml-[21px] mr-2.5 pl-[21px] pt-1.5 pb-0.5 flex flex-col gap-0.5"
                        style={{ borderLeft: "1px solid var(--line-ctrl)" }}
                      >
                      {shownActions.map((act) => {
                        const skipped = excludedPaths.has(act.sourcePath);
                        const renamedBase = act.conflictRename
                          ? folderBaseName(act.targetPath)
                          : null;
                        return (
                          <div
                            key={act.sourcePath}
                            role="checkbox"
                            aria-checked={!skipped}
                            tabIndex={exp ? 0 : -1}
                            onClick={() => onToggleExclude(act.sourcePath)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                onToggleExclude(act.sourcePath);
                              }
                            }}
                            className="group flex items-center gap-2 h-[28px] px-1.5 rounded-[6px] text-[12px] cursor-pointer hover:bg-[var(--surface-hover)] transition-opacity"
                            style={{ opacity: skipped ? 0.42 : 1 }}
                          >
                            <span aria-hidden="true" className={`d-chk ${skipped ? "" : "on"}`}>
                              {!skipped && <Check size={11} strokeWidth={2.75} />}
                            </span>

                            <div className="flex-1 min-w-0 flex items-center gap-1.5">
                              <span
                                className={`font-medium truncate ${skipped ? "line-through" : ""}`}
                                style={{ color: "var(--ink-1)" }}
                                title={act.sourceName}
                              >
                                {act.sourceName}
                              </span>
                              {renamedBase && (
                                <span
                                  className="font-mono-ui text-[10.5px] whitespace-nowrap shrink-0"
                                  style={{ color: "var(--amber)" }}
                                >
                                  → {renamedBase}
                                </span>
                              )}
                            </div>

                            <span className="inline-flex items-center gap-0.5 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity shrink-0">
                              <button
                                type="button"
                                tabIndex={exp ? 0 : -1}
                                aria-label={`${t.quickLook}: ${act.sourceName}`}
                                title={t.quickLook}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onQuickLook(act.sourcePath);
                                }}
                                className="w-5 h-5 rounded-[5px] inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer"
                                style={{ color: "var(--ink-2)" }}
                              >
                                <Eye size={11.5} strokeWidth={1.85} />
                              </button>
                              <button
                                type="button"
                                tabIndex={exp ? 0 : -1}
                                aria-label={`${isWindowsPlatform() ? t.explorer : t.finder}: ${act.sourceName}`}
                                title={isWindowsPlatform() ? t.explorer : t.finder}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onRevealInFinder(act.sourcePath);
                                }}
                                className="w-5 h-5 rounded-[5px] inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer"
                                style={{ color: "var(--ink-2)" }}
                              >
                                <ExternalLink size={11.5} strokeWidth={1.85} />
                              </button>
                            </span>

                            <span
                              className="text-[11px] tabular shrink-0"
                              style={{ color: "var(--ink-3)" }}
                            >
                              {formatBytes(act.size)}
                            </span>
                          </div>
                        );
                      })}

                      {(extraCount > 0 || expandedAll) &&
                        folderActions.length > PREVIEW_LIMIT && (
                          <button
                            type="button"
                            tabIndex={exp ? 0 : -1}
                            onClick={() =>
                              setShowAllFolders((prev) => {
                                const next = new Set(prev);
                                if (next.has(grp.folderName)) {
                                  next.delete(grp.folderName);
                                } else {
                                  next.add(grp.folderName);
                                }
                                return next;
                              })
                            }
                            className="text-left text-[11px] px-1.5 pt-1 pb-0.5 border-none bg-transparent cursor-pointer tabular"
                            style={{ color: "var(--ink-3)" }}
                          >
                            {expandedAll ? t.showLess : t.moreFiles(extraCount)}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })
      )}
      </div>
    </main>
  );
};
