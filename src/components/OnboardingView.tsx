import React from "react";
import { ChevronRight, Clock, Folder, HardDrive, Settings, Shield } from "lucide-react";
import type { QuickFolder } from "../mygo";
import type { Messages } from "../i18n";
import { compactHomePath, folderBaseName } from "../utils/format";
import { WindowControls, isWindowsPlatform } from "./WindowControls";

interface OnboardingViewProps {
  quickFolders: QuickFolder[];
  recentFolders: string[];
  onPickFolder: () => void;
  onSelectFolder: (path: string) => void;
  onScanSystemCaches: () => void;
  onOpenSettings: () => void;
  t: Messages;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  quickFolders,
  recentFolders,
  onPickFolder,
  onSelectFolder,
  onScanSystemCaches,
  onOpenSettings,
  t,
}) => {
  const isWindows = isWindowsPlatform();
  return (
    <div className="flex flex-col h-full">
      {/* Quiet Integrated Header (native traffic lights sit at left 0..76px on macOS) */}
      <header className="d-topbar">
        <span className="text-[13px] font-semibold tracking-[-0.015em]">Sift</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="d-btn d-btn-ghost icon-only"
            onClick={onOpenSettings}
            title={t.settingsTitle}
            aria-label={t.settingsTitle}
          >
            <Settings size={15} strokeWidth={1.75} />
          </button>
          <WindowControls t={t} />
        </div>
      </header>

      {/* Main Zero-State Body */}
      <div className="flex-1 p-4 min-[780px]:p-6 flex flex-col justify-between min-[780px]:justify-center gap-4">
        <div className="flex-1 min-[780px]:flex-initial w-full max-w-[760px] mx-auto flex flex-col min-[780px]:grid min-[780px]:grid-cols-[1.1fr_1fr] min-[780px]:items-stretch gap-4 min-[780px]:gap-5">
          <div
            role="button"
            tabIndex={0}
            onClick={onPickFolder}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") onPickFolder();
            }}
            className="flex-1 min-[780px]:min-h-[260px] rounded-[14px] flex flex-col items-center justify-center text-center px-5 py-6 gap-3 cursor-pointer transition-colors"
          style={{
            background: "var(--surface)",
            border: "1.25px dashed var(--line-ctrl-hover)",
          }}
        >
          <div
            className="w-12 h-12 rounded-[12px] inline-flex items-center justify-center"
            style={{
              background: "var(--surface-muted)",
              border: "1px solid var(--line-ctrl)",
              color: "var(--ink-1)",
            }}
          >
            <Folder size={20} strokeWidth={1.75} />
          </div>

          <div>
            <div
              className="text-[15px] font-semibold tracking-[-0.015em]"
              style={{ color: "var(--ink-1)" }}
            >
              {t.obTitle}
            </div>
            <div
              className="text-[12px] leading-relaxed mt-1 max-w-[260px]"
              style={{ color: "var(--ink-2)" }}
            >
              {t.obSub}
            </div>
          </div>

          <button
            type="button"
            className="d-btn d-btn-primary mt-1"
            onClick={(e) => {
              e.stopPropagation();
              onPickFolder();
            }}
          >
            {t.obPick}
          </button>
        </div>

        {/* 2x2 Uniform 32px Quick Shortcuts */}
        <div className="flex flex-col justify-center">
          <div
            className="text-[11px] font-semibold px-1 pb-1.5"
            style={{ color: "var(--ink-2)" }}
          >
            {t.obQuickTitle}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {quickFolders
              .filter((qf) => qf.exists)
              .slice(0, 4)
              .map((qf) => (
                <button
                  key={qf.id}
                  type="button"
                  className="d-btn d-btn-secondary justify-start px-2.5"
                  onClick={() => onSelectFolder(qf.path)}
                >
                  <Folder size={13} strokeWidth={1.75} style={{ color: "var(--ink-2)" }} />
                  <span className="truncate">{t.quickFolders[qf.id] ?? qf.label}</span>
                </button>
              ))}
          </div>

          <button
            type="button"
            onClick={onScanSystemCaches}
            className="mt-2 w-full rounded-[9px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors"
            style={{
              background: "var(--surface)",
              border: "1px solid var(--line-ctrl)",
              boxShadow: "var(--shadow-btn)",
            }}
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <span
                className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center shrink-0"
                style={{
                  background: "var(--emerald-soft)",
                  color: "var(--emerald)",
                }}
              >
                <HardDrive size={14} strokeWidth={1.9} />
              </span>
              <span className="min-w-0">
                <span
                  className="block text-[12px] font-semibold leading-tight truncate"
                  style={{ color: "var(--ink-1)" }}
                >
                  {isWindows ? t.winQuickClean : t.systemCaches}
                </span>
                <span
                  className="block text-[10.5px] leading-tight mt-0.5 truncate"
                  style={{ color: "var(--ink-3)" }}
                >
                  {isWindows ? t.winQuickCleanSub : t.systemCachesSub}
                </span>
              </span>
            </span>
            <ChevronRight size={14} strokeWidth={1.85} className="shrink-0" style={{ color: "var(--ink-3)" }} />
          </button>

          {recentFolders.length > 0 && (
            <div className="mt-3">
              <div
                className="text-[11px] font-semibold px-1 pb-1"
                style={{ color: "var(--ink-2)" }}
              >
                {t.recentFolders}
              </div>
              <div className="flex flex-col gap-1">
                {recentFolders.slice(0, 3).map((rp) => (
                  <button
                    key={rp}
                    type="button"
                    title={rp}
                    onClick={() => onSelectFolder(rp)}
                    className="w-full h-[30px] px-2.5 rounded-[8px] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors"
                    style={{
                      background: "var(--surface)",
                      border: "1px solid var(--line-ctrl)",
                    }}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Clock size={12} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--ink-3)" }} />
                      <span className="text-[11.5px] font-medium truncate" style={{ color: "var(--ink-1)" }}>
                        {folderBaseName(rp)}
                      </span>
                    </span>
                    <span className="font-mono-ui text-[10px] truncate max-w-[52%]" style={{ color: "var(--ink-3)" }}>
                      {compactHomePath(rp)}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        </div>

        <div
          className="flex items-center justify-center gap-1.5 text-[11px] pt-0.5 max-w-[760px] mx-auto w-full"
          style={{ color: "var(--ink-3)" }}
        >
          <Shield size={12} strokeWidth={1.9} style={{ color: "var(--emerald)" }} />
          <span>{t.obSafeFoot}</span>
        </div>
      </div>
    </div>
  );
};
