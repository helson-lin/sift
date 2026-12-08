import React, { useEffect, useState } from "react";
import { AlertTriangle, File, Folder, Shield, Trash2, X } from "lucide-react";
import type { CleanupPreview, ScanProgress, TaskProgress, TrashItemResult } from "../mygo";
import type { Messages } from "../i18n";
import { folderBaseName, formatBytes } from "../utils/format";

interface FooterDockProps {
  mode: "clean" | "organize";
  selectedCount: number;
  selectedBytes: number;
  totalFolderSize: number;
  drawerOpen: boolean;
  preview: CleanupPreview | null;
  onToggleDrawer: () => void;
  onRemoveFromSelection: (path: string) => void;
  onConfirmTrash: () => void;
  activeOrganizeCount: number;
  onApplyOrganize: () => void;
  scanning: boolean;
  scanProgress: ScanProgress | null;
  onCancelScan: () => void;
  taskProgress: TaskProgress | null;
  onCancelTask: () => void;
  trashFailures: TrashItemResult[];
  onDismissFailures: () => void;
  t: Messages;
}

const DRAWER_BATCH = 40;

export const FooterDock: React.FC<FooterDockProps> = ({
  mode,
  selectedCount,
  selectedBytes,
  totalFolderSize,
  drawerOpen,
  preview,
  onToggleDrawer,
  onRemoveFromSelection,
  onConfirmTrash,
  activeOrganizeCount,
  onApplyOrganize,
  scanning,
  scanProgress,
  onCancelScan,
  taskProgress,
  onCancelTask,
  trashFailures,
  onDismissFailures,
  t,
}) => {
  const [renderLimit, setRenderLimit] = useState<number>(DRAWER_BATCH);

  useEffect(() => {
    if (drawerOpen) {
      setRenderLimit(DRAWER_BATCH);
    }
  }, [drawerOpen, selectedCount]);

  // Active scan bar (always cancellable right from the footer)
  if (scanning && !taskProgress) {
    const label =
      scanProgress?.stage === "hashing"
        ? t.hashingStatus
        : t.scanningStatus(
            scanProgress?.scannedFiles ?? 0,
            formatBytes(scanProgress?.totalBytes ?? 0),
          );

    return (
      <footer
        className="h-[56px] px-3 flex items-center justify-between gap-2.5 shrink-0 z-10"
        style={{
          borderTop: "1px solid var(--line-subtle)",
          background: "var(--surface)",
        }}
      >
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <div
            className="flex justify-between text-[11.5px] font-medium tabular"
            style={{ color: "var(--ink-1)" }}
          >
            <span className="truncate">{label}</span>
          </div>
          <div
            role="progressbar"
            aria-label={label}
            className="h-1 rounded-full overflow-hidden"
            style={{ background: "var(--surface-muted)" }}
          >
            <div
              className="h-full w-2/3 rounded-full animate-pulse"
              style={{ background: "var(--accent)" }}
            />
          </div>
        </div>
        <button type="button" className="d-btn d-btn-secondary" onClick={onCancelScan}>
          {t.cancel}
        </button>
      </footer>
    );
  }

  // Active async progress bar (non-blocking & cancellable for 1 or 10,000 files)
  if (taskProgress) {
    const pct =
      taskProgress.total > 0
        ? Math.round((taskProgress.done / taskProgress.total) * 100)
        : 0;
    const label =
      taskProgress.kind === "trash"
        ? t.movingProg(taskProgress.done, taskProgress.total)
        : t.orgProg(taskProgress.done, taskProgress.total);

    return (
      <footer
        className="h-[56px] px-3 flex items-center justify-between gap-2.5 shrink-0 z-10"
        style={{
          borderTop: "1px solid var(--line-subtle)",
          background: "var(--surface)",
        }}
      >
        <div className="flex-1 min-w-0 flex flex-col gap-1.5">
          <div
            className="flex justify-between text-[11.5px] font-medium tabular"
            style={{ color: "var(--ink-1)" }}
          >
            <span className="truncate">{label}</span>
            <span style={{ color: "var(--ink-3)" }}>{pct}%</span>
          </div>
          <div
            role="progressbar"
            aria-label={label}
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-1 rounded-full overflow-hidden"
            style={{ background: "var(--surface-muted)" }}
          >
            <div
              className="h-full rounded-full transition-[width] duration-100 ease-linear"
              style={{ width: `${pct}%`, background: "var(--accent)" }}
            />
          </div>
        </div>
        <button type="button" className="d-btn d-btn-secondary" onClick={onCancelTask}>
          {t.cancel}
        </button>
      </footer>
    );
  }

  const isDrawerVisible = mode === "clean" && drawerOpen && selectedCount > 0;
  const allItems = preview?.items ?? [];
  const shownItems = allItems.slice(0, renderLimit);

  const handleDrawerScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    if (
      renderLimit < allItems.length &&
      el.scrollTop + el.clientHeight >= el.scrollHeight - 80
    ) {
      setRenderLimit((prev) => Math.min(allItems.length, prev + DRAWER_BATCH));
    }
  };

  return (
    <>
      {/* Subtle Backdrop Scrim to Separate Sheet & Allow Click-Outside Dismiss */}
      <div
        aria-hidden="true"
        onClick={onToggleDrawer}
        className={`d-drawer-scrim ${isDrawerVisible ? "open" : ""}`}
      />

      {/* Clipped Stage so Sheet Glides Cleanly Up Out of the Footer Seam */}
      <div className="d-drawer-stage">
        <div
          role="region"
          aria-label={t.drawerTitle}
          className={`d-drawer ${isDrawerVisible ? "open" : ""}`}
          aria-hidden={!isDrawerVisible}
          inert={!isDrawerVisible}
        >
          <div
            className="flex items-center justify-between text-[11.5px] font-semibold pb-2"
            style={{ borderBottom: "1px solid var(--line-subtle)" }}
          >
            <span>{t.drawerTitle}</span>
            <span className="tabular" style={{ color: "var(--ink-1)" }}>
              {formatBytes(preview ? preview.totalSize : selectedBytes)}
            </span>
          </div>

          <div
            onScroll={handleDrawerScroll}
            className="d-scroll max-h-[168px] mt-1.5 flex flex-col gap-1"
          >
            {shownItems.map((item) => (
              <div
                key={item.path}
                className="flex items-center justify-between gap-2 text-[11.5px] px-2.5 py-1.5 rounded-[7px] shrink-0"
                style={{
                  background: "var(--win-bg)",
                  border: "1px solid var(--line-subtle)",
                  opacity: item.blocked ? 0.72 : 1,
                }}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  {item.isDir ? (
                    <Folder size={12} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--ink-3)" }} />
                  ) : (
                    <File size={12} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--ink-3)" }} />
                  )}
                  <span className="truncate" title={item.path}>
                    {item.name}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5 shrink-0">
                  {item.blocked ? (
                    <span
                      title={item.blockNote || t.blockedTag}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                      style={{
                        background: "var(--emerald-soft)",
                        color: "var(--emerald)",
                      }}
                    >
                      <Shield size={10} strokeWidth={2.2} />
                      {t.blockedTag}
                    </span>
                  ) : (
                    <span
                      className="tabular shrink-0"
                      style={{ color: "var(--ink-2)" }}
                    >
                      {formatBytes(item.size)}
                    </span>
                  )}
                  <button
                    type="button"
                    tabIndex={isDrawerVisible ? 0 : -1}
                    aria-label={`${t.removeFromBatch}: ${item.name}`}
                    title={t.removeFromBatch}
                    onClick={() => onRemoveFromSelection(item.path)}
                    className="w-5 h-5 rounded-[5px] inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
                    style={{ color: "var(--ink-3)" }}
                  >
                    <X size={11} strokeWidth={2.1} />
                  </button>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Partial Trash Failure Banner (never silently drop per-item Trash failures) */}
      {trashFailures.length > 0 && !isDrawerVisible && (
        <div
          role="alert"
          className="shrink-0 px-3 py-2 z-20 flex flex-col gap-1.5"
          style={{
            background: "var(--amber-soft)",
            borderTop: "1px solid var(--line-ctrl)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold min-w-0 truncate"
              style={{ color: "var(--amber)" }}
            >
              <AlertTriangle size={13} strokeWidth={2} className="shrink-0" />
              <span className="truncate">{t.trashFailedTitle(trashFailures.length)}</span>
            </span>
            <button
              type="button"
              className="d-btn d-btn-ghost sub shrink-0"
              onClick={onDismissFailures}
            >
              {t.dismiss}
            </button>
          </div>
          <div className="d-scroll max-h-[84px] flex flex-col gap-1">
            {trashFailures.slice(0, 8).map((f) => (
              <div
                key={f.path}
                className="flex items-center justify-between gap-2 text-[10.5px] px-2 py-1 rounded-[6px]"
                style={{
                  background: "var(--surface)",
                  color: "var(--ink-2)",
                  border: "1px solid var(--line-subtle)",
                }}
              >
                <span className="truncate font-medium" title={f.path} style={{ color: "var(--ink-1)" }}>
                  {folderBaseName(f.path)}
                </span>
                <span className="truncate max-w-[60%] text-right" title={f.error}>
                  {f.error}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Docked 56px Footer */}
      <footer
        className="relative h-[56px] px-3 min-[600px]:px-4 flex items-center justify-between gap-3 shrink-0 z-30"
        style={{
          borderTop: "1px solid var(--line-subtle)",
          background: "var(--surface)",
        }}
      >
        {mode === "clean" ? (
          <>
            <div
              className="d-footer-wide-only items-center text-[11.5px] tabular min-w-0"
              style={{
                color: selectedCount > 0 ? "var(--ink-1)" : "var(--ink-2)",
                fontWeight: selectedCount > 0 ? 500 : 400,
              }}
            >
              <span className="truncate">
                {selectedCount > 0
                  ? t.wheelSummary(selectedCount, formatBytes(selectedBytes))
                  : t.selectedSub(selectedCount, formatBytes(totalFolderSize))}
              </span>
            </div>
            <div className="flex items-center justify-between min-[600px]:justify-end gap-2 w-full min-[600px]:w-auto shrink-0">
              <button
                type="button"
                className="d-btn d-btn-secondary min-w-0"
                disabled={selectedCount === 0}
                aria-expanded={drawerOpen}
                onClick={onToggleDrawer}
              >
                <span className="truncate">
                  {drawerOpen ? t.closeList : t.reviewBtn(selectedCount)}
                </span>
              </button>
              <button
                type="button"
                className="d-btn d-btn-primary min-w-[124px] max-w-[60%] min-[600px]:max-w-none"
                disabled={selectedCount === 0}
                onClick={() => {
                  if (!drawerOpen) {
                    onToggleDrawer();
                  } else {
                    onConfirmTrash();
                  }
                }}
              >
                <Trash2 size={13} strokeWidth={1.85} className="shrink-0" />
                <span className="truncate">
                  {drawerOpen ? t.confirmTrash(selectedCount) : t.moveTrash}
                </span>
              </button>
            </div>
          </>
        ) : (
          <>
            <span
              className="text-[11.5px] truncate"
              style={{ color: "var(--ink-2)" }}
            >
              {t.orgFooterNote}
            </span>
            <button
              type="button"
              className="d-btn d-btn-primary min-w-[116px] shrink-0"
              disabled={activeOrganizeCount === 0}
              onClick={onApplyOrganize}
            >
              <span className="truncate">{t.applyOrg}</span>
            </button>
          </>
        )}
      </footer>
    </>
  );
};
