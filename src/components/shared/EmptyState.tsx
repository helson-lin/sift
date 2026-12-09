import React from "react";
import { Check, RefreshCw } from "lucide-react";

interface CompletionEmptyStateProps {
  title: string;
  subtitle?: string;
  animated?: boolean;
  compactGap?: boolean;
  subtitleMaxWidthClass?: string;
  children?: React.ReactNode;
}

export const CompletionEmptyState: React.FC<CompletionEmptyStateProps> = ({
  title,
  subtitle,
  animated = true,
  compactGap = false,
  subtitleMaxWidthClass = "max-w-[240px]",
  children,
}) => {
  return (
    <div
      className={`flex-1 flex flex-col items-center justify-center text-center px-5 py-7 ${
        compactGap ? "gap-2" : "gap-2.5"
      }`}
    >
      <div
        className={`${animated ? "d-empty-badge " : ""}w-11 h-11 rounded-full inline-flex items-center justify-center`}
        style={{
          background: "var(--emerald-soft)",
          color: "var(--emerald)",
        }}
      >
        <Check size={20} strokeWidth={2.2} />
      </div>
      <div
        className={`${animated ? "d-empty-copy " : ""}text-[15px] font-semibold tracking-[-0.015em]`}
        style={{ color: "var(--ink-1)" }}
      >
        {title}
      </div>
      {subtitle && (
        <div
          className={`${animated ? "d-empty-copy " : ""}text-[12px] leading-relaxed ${subtitleMaxWidthClass}`}
          style={{ color: "var(--ink-2)" }}
        >
          {subtitle}
        </div>
      )}
      {children}
    </div>
  );
};

interface ScanningEmptyStateProps {
  label: string;
}

export const ScanningEmptyState: React.FC<ScanningEmptyStateProps> = ({ label }) => {
  return (
    <div className="flex-1 flex flex-col items-center justify-center text-center px-5 py-7 gap-2.5">
      <div
        className="w-11 h-11 rounded-full inline-flex items-center justify-center"
        style={{
          background: "var(--surface-muted)",
          border: "1px solid var(--line-subtle)",
          color: "var(--ink-2)",
        }}
      >
        <RefreshCw size={18} strokeWidth={2} className="animate-spin" />
      </div>
      <div
        className="text-[14px] font-semibold tracking-[-0.015em] tabular"
        style={{ color: "var(--ink-1)" }}
      >
        {label}
      </div>
    </div>
  );
};
