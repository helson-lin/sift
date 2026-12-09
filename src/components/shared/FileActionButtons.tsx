import React from "react";
import { ExternalLink, Eye, Shield } from "lucide-react";
import type { Messages } from "../../i18n";
import { isWindowsPlatform } from "../../utils/platform";

interface FileActionButtonsProps {
  variant?: "icon" | "sub";
  compact?: boolean;
  showQuickLook?: boolean;
  tabIndex?: number;
  itemName?: string;
  onQuickLook: () => void;
  onReveal: () => void;
  onProtect?: () => void;
  t: Messages;
}

export const FileActionButtons: React.FC<FileActionButtonsProps> = ({
  variant = "icon",
  compact = false,
  showQuickLook = true,
  tabIndex,
  itemName,
  onQuickLook,
  onReveal,
  onProtect,
  t,
}) => {
  const revealLabel = isWindowsPlatform() ? t.explorer : t.finder;

  if (variant === "sub") {
    return (
      <>
        {showQuickLook && (
          <button
            type="button"
            tabIndex={tabIndex}
            className="d-btn d-btn-secondary sub"
            onClick={(e) => {
              e.stopPropagation();
              onQuickLook();
            }}
          >
            <Eye size={12} strokeWidth={1.75} />
            <span>{t.quickLook}</span>
          </button>
        )}
        <button
          type="button"
          tabIndex={tabIndex}
          className="d-btn d-btn-secondary sub"
          onClick={(e) => {
            e.stopPropagation();
            onReveal();
          }}
        >
          <ExternalLink size={12} strokeWidth={1.75} />
          <span>{revealLabel}</span>
        </button>
        {onProtect && (
          <button
            type="button"
            tabIndex={tabIndex}
            className="d-btn d-btn-secondary sub"
            onClick={(e) => {
              e.stopPropagation();
              onProtect();
            }}
          >
            <Shield size={12} strokeWidth={1.75} />
            <span>{t.protect}</span>
          </button>
        )}
      </>
    );
  }

  const btnSize = compact ? "w-5 h-5 rounded-[5px]" : "w-[26px] h-[26px] rounded-[6px]";
  const eyeSize = compact ? 11.5 : 13;
  const extSize = compact ? 11.5 : 12.5;
  const quickLookLabel = itemName ? `${t.quickLook}: ${itemName}` : t.quickLook;
  const quickLookTitle = compact ? t.quickLook : `${t.quickLook} (${t.quickLookShortcut})`;
  const revealAria = itemName ? `${revealLabel}: ${itemName}` : revealLabel;

  return (
    <>
      {showQuickLook && (
        <button
          type="button"
          tabIndex={tabIndex}
          title={quickLookTitle}
          aria-label={quickLookLabel}
          onClick={(e) => {
            e.stopPropagation();
            onQuickLook();
          }}
          className={`${btnSize} inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer transition-colors`}
          style={{ color: "var(--ink-2)" }}
        >
          <Eye size={eyeSize} strokeWidth={compact ? 1.85 : 1.8} />
        </button>
      )}
      <button
        type="button"
        tabIndex={tabIndex}
        title={revealLabel}
        aria-label={revealAria}
        onClick={(e) => {
          e.stopPropagation();
          onReveal();
        }}
        className={`${btnSize} inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--surface-muted)] cursor-pointer transition-colors`}
        style={{ color: "var(--ink-2)" }}
      >
        <ExternalLink size={extSize} strokeWidth={compact ? 1.85 : 1.8} />
      </button>
      {onProtect && (
        <button
          type="button"
          tabIndex={tabIndex}
          title={t.protect}
          aria-label={t.protect}
          onClick={(e) => {
            e.stopPropagation();
            onProtect();
          }}
          className={`${btnSize} inline-flex items-center justify-center border-none bg-transparent hover:bg-[var(--emerald-soft)] hover:text-[var(--emerald)] cursor-pointer transition-colors`}
          style={{ color: "var(--ink-2)" }}
        >
          <Shield size={13} strokeWidth={1.8} />
        </button>
      )}
    </>
  );
};
