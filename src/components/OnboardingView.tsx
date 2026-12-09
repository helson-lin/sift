import React from "react";
import { ChevronRight, Clock, Folder, HardDrive, Radio, Search, Settings, Shield, ShieldCheck } from "lucide-react";
import type { DiskVolume, QuickFolder, WatchStatusSnapshot } from "../mygo";
import type { Messages } from "../i18n";
import { compactHomePath, folderBaseName, formatBytes } from "../utils/format";
import { isWindowsPlatform } from "../utils/platform";
import { WindowControls } from "./WindowControls";

interface OnboardingViewProps {
  disks: DiskVolume[];
  homeDir: string;
  quickFolders: QuickFolder[];
  recentFolders: string[];
  watchStatus: WatchStatusSnapshot;
  onStartSmartCheckup: () => void;
  onPickFolder: () => void;
  onSelectFolder: (path: string) => void;
  onScanSystemCaches: () => void;
  onOpenSettings: () => void;
  onOpenWatchSettings: () => void;
  t: Messages;
}

function formatRecentChipLabel(path: string, peers: string[]): string {
  const base = folderBaseName(path);
  const hasDuplicateBase = peers.some((p) => p !== path && folderBaseName(p) === base);
  if (!hasDuplicateBase) {
    return base;
  }
  if (compactHomePath(path) === "~") {
    return "~";
  }
  const parts = path.split(/[/\\]+/).filter(Boolean);
  if (parts[0] === "Volumes" && parts.length >= 2) {
    return `${parts[1]}/${base}`;
  }
  if (parts.length >= 2) {
    return `${parts[parts.length - 2]}/${base}`;
  }
  return base;
}

export const OnboardingView: React.FC<OnboardingViewProps> = ({
  disks,
  homeDir,
  quickFolders,
  recentFolders,
  watchStatus,
  onStartSmartCheckup,
  onPickFolder,
  onSelectFolder,
  onScanSystemCaches,
  onOpenSettings,
  onOpenWatchSettings,
  t,
}) => {
  const isWindows = isWindowsPlatform();
  const visibleRecents = recentFolders.slice(0, 3);
  const visibleQuickFolders = quickFolders.filter((qf) => qf.exists).slice(0, 4);
  const hasRules = watchStatus.rules.length > 0;
  const watchActive = !watchStatus.paused && watchStatus.activeCount > 0;
  const primaryDisk = disks.find((d) => d.isSystem) ?? disks[0] ?? null;
  const extraDisks = primaryDisk ? disks.filter((d) => d.id !== primaryDisk.id) : [];
  const quickCleanLabel = isWindows ? t.winQuickClean : t.systemCaches;

  const primaryPct = primaryDisk ? Math.max(0, Math.min(100, primaryDisk.usedPct)) : 0;
  const primaryBarColor =
    primaryPct >= 90
      ? "var(--danger)"
      : primaryPct >= 75
        ? "var(--amber)"
        : "var(--emerald)";

  return (
    <div className="flex flex-col h-full">
      {/* Quiet Integrated Header (native traffic lights sit at left 0..76px on macOS) */}
      <header className="d-topbar">
        <span className="text-[13px] font-semibold tracking-[-0.015em]">Sift</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="d-btn d-btn-ghost icon-only relative"
            onClick={onOpenWatchSettings}
            title={t.watchHeaderTitle}
            aria-label={t.watchHeaderTitle}
          >
            <Radio size={14} strokeWidth={1.75} />
            {hasRules && (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
                style={{
                  background: watchActive
                    ? "var(--emerald)"
                    : watchStatus.paused
                      ? "var(--amber)"
                      : "var(--ink-3)",
                }}
              />
            )}
          </button>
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

      {/* Main Disk-First Home Body */}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pt-2 pb-3 min-[780px]:p-6 flex flex-col justify-between gap-3">
        <div className="w-full max-w-[760px] mx-auto flex flex-col min-[780px]:grid min-[780px]:grid-cols-[1.15fr_1fr] min-[780px]:items-start gap-3 min-[780px]:gap-5 min-[780px]:my-auto">
          {/* Column 1: System Disk Hero Card & Extra Disks */}
          <div className="flex flex-col gap-2">
            <div
              className="rounded-[12px] p-3.5 flex flex-col gap-3"
              style={{
                background: "var(--surface)",
                border: "1px solid var(--line-ctrl)",
                boxShadow: "var(--shadow-btn)",
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-[34px] h-[34px] rounded-[9px] inline-flex items-center justify-center shrink-0"
                  style={{
                    background: "var(--emerald-soft)",
                    color: "var(--emerald)",
                  }}
                >
                  <HardDrive size={16} strokeWidth={1.85} />
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[14px] font-semibold tracking-[-0.015em] truncate"
                    style={{ color: "var(--ink-1)" }}
                  >
                    {primaryDisk ? primaryDisk.name : t.smartCheckup}
                  </div>
                  <div
                    className="text-[11px] truncate mt-0.5"
                    style={{ color: "var(--ink-3)" }}
                  >
                    {t.smartCheckupSub}
                  </div>
                </div>
                {primaryDisk && (
                  <span
                    className="text-[11.5px] font-mono font-semibold shrink-0"
                    style={{ color: "var(--ink-1)" }}
                  >
                    {t.diskFree(formatBytes(primaryDisk.freeBytes))}
                  </span>
                )}
              </div>

              {primaryDisk && (
                <div className="flex flex-col gap-1">
                  <div
                    className="w-full h-[4px] rounded-full overflow-hidden"
                    style={{ background: "var(--surface-muted)" }}
                  >
                    <div
                      className="d-disk-bar-fill"
                      style={{
                        width: `${primaryPct.toFixed(1)}%`,
                        background: primaryBarColor,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10.5px] font-mono">
                    <span style={{ color: "var(--ink-3)" }}>
                      {formatBytes(primaryDisk.usedBytes)} / {formatBytes(primaryDisk.totalBytes)}
                    </span>
                    <span className="font-medium" style={{ color: "var(--ink-2)" }}>
                      {Math.round(primaryPct)}%
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                className="d-btn d-btn-primary w-full justify-center gap-1.5"
                onClick={onStartSmartCheckup}
              >
                <ShieldCheck size={14} strokeWidth={2} className="shrink-0" />
                <span className="truncate">{t.obStartCheckup}</span>
              </button>

              <div className={homeDir ? "grid grid-cols-2 gap-1.5" : ""}>
                <button
                  type="button"
                  className="d-btn d-btn-secondary w-full justify-center gap-1.5 text-[11.5px]"
                  onClick={onScanSystemCaches}
                  title={isWindows ? t.winQuickCleanSub : t.systemCachesSub}
                >
                  <HardDrive
                    size={12}
                    strokeWidth={1.8}
                    style={{ color: "var(--emerald)" }}
                    className="shrink-0"
                  />
                  <span className="truncate">{quickCleanLabel}</span>
                </button>
                {homeDir && (
                  <button
                    type="button"
                    className="d-btn d-btn-secondary w-full justify-center gap-1.5 text-[11.5px]"
                    onClick={() => onSelectFolder(homeDir)}
                    title={t.deepScanHomeTitle}
                  >
                    <Search
                      size={12}
                      strokeWidth={1.8}
                      style={{ color: "var(--ink-2)" }}
                      className="shrink-0"
                    />
                    <span className="truncate">{t.deepScanHome}</span>
                  </button>
                )}
              </div>
            </div>

            {extraDisks.length > 0 && (
              <div className="flex flex-col gap-1.5">
                {extraDisks.map((d) => {
                  const pct = Math.max(0, Math.min(100, d.usedPct));
                  const barColor =
                    pct >= 90
                      ? "var(--danger)"
                      : pct >= 75
                        ? "var(--amber)"
                        : "var(--emerald)";
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onSelectFolder(d.scanTarget)}
                      title={t.diskTooltip(
                        d.name,
                        formatBytes(d.usedBytes),
                        formatBytes(d.totalBytes),
                        formatBytes(d.freeBytes),
                      )}
                      className="d-cache-card w-full rounded-[12px] px-3.5 py-2.5 flex items-center gap-3 text-left cursor-pointer appearance-none"
                    >
                      <div
                        className="w-[34px] h-[34px] rounded-[9px] inline-flex items-center justify-center shrink-0"
                        style={{
                          background: "var(--surface-muted)",
                          border: "1px solid var(--line-ctrl)",
                          color: "var(--ink-2)",
                        }}
                      >
                        <HardDrive size={15} strokeWidth={1.8} />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                        <div className="flex items-center justify-between gap-2 min-w-0">
                          <span
                            className="truncate text-[12.5px] font-semibold tracking-[-0.01em]"
                            style={{ color: "var(--ink-1)" }}
                          >
                            {d.name}
                          </span>
                          <span
                            className="text-[11px] font-mono font-medium shrink-0"
                            style={{ color: "var(--ink-2)" }}
                          >
                            {t.diskFree(formatBytes(d.freeBytes))}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="flex-1 h-[4px] rounded-full overflow-hidden"
                            style={{ background: "var(--surface-muted)" }}
                          >
                            <div
                              className="d-disk-bar-fill"
                              style={{
                                width: `${pct.toFixed(1)}%`,
                                background: barColor,
                              }}
                            />
                          </div>
                          <span
                            className="text-[10px] font-mono shrink-0"
                            style={{ color: "var(--ink-3)" }}
                          >
                            {Math.round(pct)}%
                          </span>
                        </div>
                      </div>
                      <ChevronRight
                        size={14}
                        strokeWidth={1.85}
                        style={{ color: "var(--ink-3)" }}
                        className="shrink-0"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Column 2: Drop / Choose Folder + Quick Folders */}
          <div className="flex flex-col gap-3">
            <div className="d-dropzone">
              <div
                role="button"
                tabIndex={0}
                onClick={onPickFolder}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onPickFolder();
                  }
                }}
                className="w-full px-3.5 py-3 flex items-center gap-3 text-left cursor-pointer focus-visible:outline-[1.5px] focus-visible:outline-[var(--focus-ring)] -outline-offset-2 rounded-[12px]"
              >
                <div
                  className="w-[34px] h-[34px] rounded-[9px] inline-flex items-center justify-center shrink-0"
                  style={{
                    background: "var(--surface-muted)",
                    border: "1px solid var(--line-ctrl)",
                    color: "var(--ink-1)",
                  }}
                >
                  <Folder size={16} strokeWidth={1.75} />
                </div>
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[12.5px] font-semibold tracking-[-0.01em] truncate"
                    style={{ color: "var(--ink-1)" }}
                  >
                    {t.obTitle}
                  </div>
                  <div
                    className="text-[11px] leading-snug mt-0.5 line-clamp-2"
                    style={{ color: "var(--ink-3)" }}
                  >
                    {t.obDropHint}
                  </div>
                </div>
                <ChevronRight
                  size={14}
                  strokeWidth={1.85}
                  style={{ color: "var(--ink-3)" }}
                  className="shrink-0"
                />
              </div>

              {visibleRecents.length > 0 && (
                <div className="d-recent-tray" aria-label={t.recentFolders}>
                  <span
                    className="inline-flex items-center gap-1 text-[10.5px] font-medium shrink-0 pr-0.5"
                    style={{ color: "var(--ink-2)" }}
                  >
                    <Clock size={11} strokeWidth={1.85} style={{ color: "var(--ink-3)" }} />
                    <span>{t.recentFolders}</span>
                  </span>
                  {visibleRecents.map((rp) => (
                    <button
                      key={rp}
                      type="button"
                      title={rp}
                      aria-label={`${t.recentFolders}: ${rp}`}
                      onClick={() => onSelectFolder(rp)}
                      className="d-recent-chip"
                    >
                      <Folder size={11} strokeWidth={1.8} className="shrink-0" style={{ color: "var(--ink-3)" }} />
                      <span className="truncate">{formatRecentChipLabel(rp, visibleRecents)}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {visibleQuickFolders.length > 0 && (
              <div>
                <div
                  className="text-[11px] font-semibold px-1 pb-1.5"
                  style={{ color: "var(--ink-2)" }}
                >
                  {t.obQuickTitle}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {visibleQuickFolders.map((qf) => (
                    <button
                      key={qf.id}
                      type="button"
                      className="d-btn d-btn-secondary d-quick-btn"
                      onClick={() => onSelectFolder(qf.path)}
                    >
                      <Folder
                        size={13}
                        strokeWidth={1.75}
                        className="shrink-0"
                        style={{ color: "var(--ink-2)" }}
                      />
                      <span className="truncate">{t.quickFolders[qf.id] ?? qf.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div
          className="flex items-center justify-center gap-1.5 text-[11px] pt-0.5 max-w-[760px] mx-auto w-full shrink-0"
          style={{ color: "var(--ink-3)" }}
        >
          <Shield size={12} strokeWidth={1.9} style={{ color: "var(--emerald)" }} />
          <span>{t.obSafeFoot}</span>
        </div>
      </div>
    </div>
  );
};
