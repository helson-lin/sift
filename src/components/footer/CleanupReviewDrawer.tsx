import React, { useEffect, useState } from "react";
import { File, Folder, Shield, X } from "lucide-react";
import type { CleanupPreview } from "../../mygo";
import type { Messages } from "../../i18n";
import { formatBytes } from "../../utils/format";

const DRAWER_BATCH = 40;

interface CleanupReviewDrawerProps {
  visible: boolean;
  selectedCount: number;
  selectedBytes: number;
  preview: CleanupPreview | null;
  onClose: () => void;
  onRemoveFromSelection: (path: string) => void;
  t: Messages;
}

export const CleanupReviewDrawer: React.FC<CleanupReviewDrawerProps> = ({
  visible,
  selectedCount,
  selectedBytes,
  preview,
  onClose,
  onRemoveFromSelection,
  t,
}) => {
  const [renderLimit, setRenderLimit] = useState<number>(DRAWER_BATCH);

  useEffect(() => {
    if (visible) {
      setRenderLimit(DRAWER_BATCH);
    }
  }, [visible, selectedCount]);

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
        onClick={onClose}
        className={`d-drawer-scrim ${visible ? "open" : ""}`}
      />

      {/* Clipped Stage so Sheet Glides Cleanly Up Out of the Footer Seam */}
      <div className="d-drawer-stage">
        <div
          role="region"
          aria-label={t.drawerTitle}
          className={`d-drawer ${visible ? "open" : ""}`}
          aria-hidden={!visible}
          inert={!visible}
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
                    tabIndex={visible ? 0 : -1}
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
    </>
  );
};
