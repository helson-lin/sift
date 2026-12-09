import React, { useEffect, useState } from "react";
import { AlertTriangle } from "lucide-react";
import type { TrashItemResult } from "../../mygo";
import type { Messages } from "../../i18n";
import { folderBaseName } from "../../utils/format";

interface TrashFailureBannerProps {
  visible: boolean;
  trashFailures: TrashItemResult[];
  onDismiss: () => void;
  t: Messages;
}

export const TrashFailureBanner: React.FC<TrashFailureBannerProps> = ({
  visible,
  trashFailures,
  onDismiss,
  t,
}) => {
  const [retainedFailures, setRetainedFailures] = useState<TrashItemResult[]>([]);

  useEffect(() => {
    if (trashFailures.length > 0) {
      setRetainedFailures(trashFailures);
    }
  }, [trashFailures]);

  const shownFailures = trashFailures.length > 0 ? trashFailures : retainedFailures;

  return (
    <div
      role={visible ? "alert" : undefined}
      aria-hidden={!visible}
      inert={!visible}
      className={`d-failure-banner ${visible ? "open" : ""}`}
    >
      <div className="d-failure-banner-inner">
        {shownFailures.length > 0 && (
          <div
            className="d-failure-banner-body px-3 py-2 flex flex-col gap-1.5"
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
                <span className="truncate">{t.trashFailedTitle(shownFailures.length)}</span>
              </span>
              <button
                type="button"
                tabIndex={visible ? 0 : -1}
                className="d-btn d-btn-ghost sub shrink-0"
                onClick={onDismiss}
              >
                {t.dismiss}
              </button>
            </div>
            <div className="d-scroll max-h-[84px] flex flex-col gap-1">
              {shownFailures.slice(0, 8).map((f) => (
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
      </div>
    </div>
  );
};
