import React, { useCallback, useEffect, useState } from "react";
import { Copy, Minus, Square, X } from "lucide-react";
import { currentWindow } from "mygo-runtime";
import type { Messages } from "../i18n";
import { usesCustomWindowControls } from "../utils/platform";

interface WindowControlsProps {
  t: Messages;
}

export const WindowControls: React.FC<WindowControlsProps> = ({ t }) => {
  const show = usesCustomWindowControls();
  const [maximized, setMaximized] = useState(false);

  const syncMaximized = useCallback(() => {
    if (!show) return;
    void currentWindow
      .isMaximized()
      .then((v) => setMaximized(v))
      .catch(() => {});
  }, [show]);

  useEffect(() => {
    if (!show) return;
    syncMaximized();
    window.addEventListener("resize", syncMaximized);
    return () => window.removeEventListener("resize", syncMaximized);
  }, [show, syncMaximized]);

  useEffect(() => {
    document.documentElement.classList.toggle("win-maximized", show && maximized);
    return () => {
      document.documentElement.classList.remove("win-maximized");
    };
  }, [show, maximized]);

  if (!show) return null;

  const maxLabel = maximized ? t.winRestore : t.winMaximize;

  return (
    <div className="d-win-controls" data-no-drag>
      <button
        type="button"
        className="d-btn d-btn-ghost sub icon-only"
        title={t.winMinimize}
        aria-label={t.winMinimize}
        onClick={() => void currentWindow.minimize().catch(() => {})}
      >
        <Minus size={13} strokeWidth={1.9} />
      </button>
      <button
        type="button"
        className="d-btn d-btn-ghost sub icon-only"
        title={maxLabel}
        aria-label={maxLabel}
        onClick={() => {
          void currentWindow
            .toggleMaximize()
            .then(() => syncMaximized())
            .catch(() => {});
        }}
      >
        {maximized ? (
          <Copy size={11.5} strokeWidth={1.85} />
        ) : (
          <Square size={11.5} strokeWidth={1.85} />
        )}
      </button>
      <button
        type="button"
        className="d-btn d-btn-ghost sub icon-only d-win-close"
        title={t.winClose}
        aria-label={t.winClose}
        onClick={() => void currentWindow.close().catch(() => {})}
      >
        <X size={13.5} strokeWidth={1.9} />
      </button>
    </div>
  );
};
