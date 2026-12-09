import React from "react";
import { Trash2 } from "lucide-react";
import type { CleanupPreview, ScanProgress, TaskProgress, TrashItemResult } from "../mygo";
import type { Messages } from "../i18n";
import type { AppMode } from "../types/clean";
import { formatBytes } from "../utils/format";
import { CleanupReviewDrawer } from "./footer/CleanupReviewDrawer";
import { ScanFooterBar } from "./footer/ScanFooterBar";
import { TaskProgressBar } from "./footer/TaskProgressBar";
import { TrashFailureBanner } from "./footer/TrashFailureBanner";

interface FooterDockProps {
  mode: AppMode;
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
  if (scanning && !taskProgress) {
    return <ScanFooterBar scanProgress={scanProgress} onCancelScan={onCancelScan} t={t} />;
  }

  if (taskProgress) {
    return <TaskProgressBar taskProgress={taskProgress} onCancelTask={onCancelTask} t={t} />;
  }

  const isDrawerVisible = mode === "clean" && drawerOpen && selectedCount > 0;
  const isFailureBannerVisible = trashFailures.length > 0 && !isDrawerVisible;

  return (
    <>
      <CleanupReviewDrawer
        visible={isDrawerVisible}
        selectedCount={selectedCount}
        selectedBytes={selectedBytes}
        preview={preview}
        onClose={onToggleDrawer}
        onRemoveFromSelection={onRemoveFromSelection}
        t={t}
      />

      <TrashFailureBanner
        visible={isFailureBannerVisible}
        trashFailures={trashFailures}
        onDismiss={onDismissFailures}
        t={t}
      />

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
