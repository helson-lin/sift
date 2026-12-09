import React from "react";

interface ToastBannerProps {
  text: string;
  open: boolean;
}

export const ToastBanner: React.FC<ToastBannerProps> = ({ text, open }) => {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={`d-toast-wrap ${open ? "open" : ""}`}
    >
      {text && (
        <div
          className="max-w-full min-[600px]:max-w-[440px] truncate px-3 py-1.5 rounded-[8px] text-[11.5px] font-medium"
          style={{
            background: "var(--toast-bg)",
            color: "var(--toast-fg)",
            border: "1px solid var(--toast-border)",
            boxShadow: "var(--toast-shadow)",
          }}
        >
          {text}
        </div>
      )}
    </div>
  );
};
