import React from "react";
import type { ScanProgress } from "../../mygo";
import type { Messages } from "../../i18n";
import { compactHomePath } from "../../utils/format";

interface ScanFooterBarProps {
  scanProgress: ScanProgress | null;
  onCancelScan: () => void;
  t: Messages;
}

export const ScanFooterBar: React.FC<ScanFooterBarProps> = ({
  scanProgress,
  onCancelScan,
  t,
}) => {
  const currentPath = scanProgress?.currentPath
    ? compactHomePath(scanProgress.currentPath)
    : "";

  return (
    <footer
      className="h-[56px] px-3 min-[600px]:px-4 flex items-center justify-between gap-2.5 shrink-0 z-10"
      style={{
        borderTop: "1px solid var(--line-subtle)",
        background: "var(--surface)",
      }}
    >
      <span
        className="font-mono-ui text-[11px] truncate flex-1 min-w-0"
        title={scanProgress?.currentPath ?? ""}
        style={{ color: "var(--ink-3)" }}
      >
        {currentPath}
      </span>
      <button type="button" className="d-btn d-btn-secondary shrink-0" onClick={onCancelScan}>
        {t.cancel}
      </button>
    </footer>
  );
};
