import React from "react";
import { ChevronDown, Clock, Folder, HardDrive, Plus, Radio, RefreshCw, Search, ShieldCheck, Settings } from "lucide-react";
import type { DiskVolume, QuickFolder, WatchStatusSnapshot } from "../../mygo";
import type { Messages } from "../../i18n";
import { SMART_CHECKUP_PATH, SYSTEM_CACHES_PATH } from "../../types/clean";
import { folderBaseName, formatBytes } from "../../utils/format";
import { WindowControls } from "../WindowControls";

interface WorkspaceHeaderProps {
  selectedPath: string;
  isSystemCaches: boolean;
  quickCleanLabel: string;
  disks: DiskVolume[];
  homeDir: string;
  quickFolders: QuickFolder[];
  recentFolders: string[];
  watchStatus: WatchStatusSnapshot;
  folderMenuOpen: boolean;
  scanning: boolean;
  busy: boolean;
  onToggleFolderMenu: () => void;
  onSelectFolder: (path: string) => void;
  onPickFolder: () => void;
  onRescan: () => void;
  onOpenSettings: () => void;
  onOpenWatchSettings: () => void;
  t: Messages;
}

export const WorkspaceHeader: React.FC<WorkspaceHeaderProps> = ({
  selectedPath,
  isSystemCaches,
  quickCleanLabel,
  disks,
  homeDir,
  quickFolders,
  recentFolders,
  watchStatus,
  folderMenuOpen,
  scanning,
  busy,
  onToggleFolderMenu,
  onSelectFolder,
  onPickFolder,
  onRescan,
  onOpenSettings,
  onOpenWatchSettings,
  t,
}) => {
  const isCheckup = selectedPath === SMART_CHECKUP_PATH;
  const isHomeScan = !!homeDir && selectedPath === homeDir;
  const matchedDisk = disks.find(
    (d) => (d.isSystem && isCheckup) || d.path === selectedPath,
  );
  const matchedQuick = quickFolders.find((qf) => qf.path === selectedPath);
  const currentLabel = isCheckup
    ? matchedDisk
      ? `${matchedDisk.name} · ${t.smartCheckup}`
      : t.smartCheckup
    : isSystemCaches
      ? quickCleanLabel
      : isHomeScan
        ? t.deepScanHome
        : matchedDisk
          ? matchedDisk.name
          : matchedQuick
            ? t.quickFolders[matchedQuick.id] ?? matchedQuick.label
            : folderBaseName(selectedPath);

  const isSpecialTarget = isCheckup || isSystemCaches || !!matchedDisk;

  return (
    <header className="d-topbar relative z-15">
      <button
        type="button"
        className="d-btn d-btn-secondary max-w-[216px]"
        aria-haspopup="menu"
        aria-expanded={folderMenuOpen}
        onClick={(e) => {
          e.stopPropagation();
          onToggleFolderMenu();
        }}
        title={isCheckup ? t.smartCheckupSub : isSystemCaches ? quickCleanLabel : selectedPath}
      >
        {isSpecialTarget ? (
          <HardDrive size={13} strokeWidth={1.85} style={{ color: "var(--emerald)" }} />
        ) : (
          <Folder size={13} strokeWidth={1.75} />
        )}
        <span className="truncate">{currentLabel}</span>
        <ChevronDown size={12} strokeWidth={1.75} style={{ opacity: 0.5 }} />
      </button>

      <div className="flex items-center gap-1">
        <button
          type="button"
          className="d-btn d-btn-ghost icon-only"
          title={t.rescan}
          aria-label={t.rescan}
          disabled={scanning || busy}
          onClick={onRescan}
        >
          <RefreshCw
            size={14}
            strokeWidth={1.75}
            className={scanning ? "animate-spin" : ""}
          />
        </button>
        <button
          type="button"
          className="d-btn d-btn-ghost icon-only relative"
          title={t.watchHeaderTitle}
          aria-label={t.watchHeaderTitle}
          onClick={onOpenWatchSettings}
        >
          <Radio size={14} strokeWidth={1.75} />
          {watchStatus.rules.length > 0 && (
            <span
              aria-hidden="true"
              className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full"
              style={{
                background:
                  !watchStatus.paused && watchStatus.activeCount > 0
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
          title={t.settingsTitle}
          aria-label={t.settingsTitle}
          onClick={onOpenSettings}
        >
          <Settings size={14} strokeWidth={1.75} />
        </button>
        <WindowControls t={t} />
      </div>

      {/* Native-style Target & Folder Popover */}
      <div
        data-no-drag
        role="menu"
        aria-hidden={!folderMenuOpen}
        inert={!folderMenuOpen}
        onClick={(e) => e.stopPropagation()}
        className="d-popover absolute top-[calc(var(--topbar-height)-2px)] left-[var(--topbar-pad-left)] w-[252px] max-h-[calc(100vh-76px)] overflow-y-auto rounded-[10px] p-1 z-40 origin-top-left transition-[opacity,transform] duration-150"
        style={{
          background: "var(--surface)",
          border: "1px solid var(--line-ctrl)",
          boxShadow: "var(--shadow-popover)",
          opacity: folderMenuOpen ? 1 : 0,
          transform: folderMenuOpen
            ? "translateY(0) scale(1)"
            : "translateY(-6px) scale(0.97)",
          pointerEvents: folderMenuOpen ? "auto" : "none",
        }}
      >
        {disks.length > 0 && (
          <>
            <div
              className="px-2 pt-1 pb-1 text-[10px] font-semibold"
              style={{ color: "var(--ink-3)" }}
            >
              {t.disksLabel}
            </div>
            <div className="flex flex-col gap-0.5">
              {disks.map((d) => {
                const active =
                  (d.isSystem && isCheckup) || (!d.isSystem && selectedPath === d.path);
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
                    role="menuitem"
                    onClick={() => onSelectFolder(d.scanTarget)}
                    title={
                      d.isSystem
                        ? `${d.name} · ${t.smartCheckupSub}`
                        : `${d.name} (${d.path}) · ${t.diskFree(formatBytes(d.freeBytes))}`
                    }
                    className={`w-full px-2 py-1.5 rounded-[6px] border-none text-left flex flex-col gap-1 cursor-pointer appearance-none ${
                      active ? "" : "bg-transparent hover:bg-[var(--surface-muted)]"
                    }`}
                    style={{
                      background: active ? "var(--surface-muted)" : undefined,
                      color: "var(--ink-1)",
                    }}
                  >
                    <div className="w-full flex items-center gap-2 min-w-0">
                      <HardDrive
                        size={12}
                        strokeWidth={1.85}
                        style={{ color: active ? "var(--emerald)" : "var(--ink-2)" }}
                        className="shrink-0"
                      />
                      <span
                        className="truncate flex-1 text-[12px] font-medium"
                        style={{ color: "var(--ink-1)" }}
                      >
                        {d.name}
                      </span>
                      <span
                        className="text-[10px] font-mono shrink-0"
                        style={{ color: "var(--ink-3)" }}
                      >
                        {t.diskFree(formatBytes(d.freeBytes))}
                      </span>
                    </div>
                    <div className="d-disk-bar">
                      <div
                        className="d-disk-bar-fill"
                        style={{
                          width: `${pct.toFixed(1)}%`,
                          background: barColor,
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
            <div
              className="h-px my-1 mx-0.5"
              style={{ background: "var(--line-subtle)" }}
            />
          </>
        )}

        {!disks.some((d) => d.isSystem) && (
          <button
            type="button"
            role="menuitem"
            onClick={() => onSelectFolder(SMART_CHECKUP_PATH)}
            className={`w-full h-[30px] px-2 rounded-[6px] border-none text-[12px] font-medium flex items-center gap-2 cursor-pointer text-left ${
              isCheckup ? "" : "bg-transparent hover:bg-[var(--surface-muted)]"
            }`}
            style={{
              background: isCheckup ? "var(--surface-muted)" : undefined,
              color: "var(--ink-1)",
            }}
          >
            <ShieldCheck size={13} strokeWidth={1.85} style={{ color: "var(--emerald)" }} className="shrink-0" />
            <span className="truncate">{t.smartCheckup}</span>
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          onClick={() => onSelectFolder(SYSTEM_CACHES_PATH)}
          className={`w-full h-[30px] px-2 rounded-[6px] border-none text-[12px] font-medium flex items-center gap-2 cursor-pointer text-left ${
            isSystemCaches ? "" : "bg-transparent hover:bg-[var(--surface-muted)]"
          }`}
          style={{
            background: isSystemCaches ? "var(--surface-muted)" : undefined,
            color: "var(--ink-1)",
          }}
        >
          <ShieldCheck size={13} strokeWidth={1.85} style={{ color: "var(--emerald)" }} className="shrink-0" />
          <span className="truncate">{quickCleanLabel}</span>
        </button>
        {homeDir && (
          <button
            type="button"
            role="menuitem"
            onClick={() => onSelectFolder(homeDir)}
            className={`w-full h-[30px] px-2 rounded-[6px] border-none text-[12px] font-medium flex items-center gap-2 cursor-pointer text-left ${
              isHomeScan ? "" : "bg-transparent hover:bg-[var(--surface-muted)]"
            }`}
            style={{
              background: isHomeScan ? "var(--surface-muted)" : undefined,
              color: "var(--ink-1)",
            }}
          >
            <Search size={13} strokeWidth={1.8} style={{ color: "var(--ink-2)" }} className="shrink-0" />
            <span className="truncate">{t.deepScanHome}</span>
          </button>
        )}

        {quickFolders.some((qf) => qf.exists) && (
          <>
            <div
              className="h-px my-1 mx-0.5"
              style={{ background: "var(--line-subtle)" }}
            />
            {quickFolders
              .filter((qf) => qf.exists)
              .map((qf) => {
                const active = selectedPath === qf.path;
                return (
                  <button
                    key={qf.id}
                    type="button"
                    role="menuitem"
                    onClick={() => onSelectFolder(qf.path)}
                    className={`w-full h-[30px] px-2 rounded-[6px] border-none text-[12px] font-medium flex items-center gap-2 cursor-pointer text-left ${
                      active ? "" : "bg-transparent hover:bg-[var(--surface-muted)]"
                    }`}
                    style={{
                      background: active ? "var(--surface-muted)" : undefined,
                      color: "var(--ink-1)",
                    }}
                  >
                    <Folder
                      size={13}
                      strokeWidth={1.75}
                      style={{ color: active ? "var(--emerald)" : "var(--ink-2)" }}
                      className="shrink-0"
                    />
                    <span className="truncate">{t.quickFolders[qf.id] ?? qf.label}</span>
                  </button>
                );
              })}
          </>
        )}
        {recentFolders.length > 0 && (
          <>
            <div
              className="h-px my-1 mx-0.5"
              style={{ background: "var(--line-subtle)" }}
            />
            <div
              className="px-2 pt-0.5 pb-1 text-[10px] font-semibold"
              style={{ color: "var(--ink-3)" }}
            >
              {t.recentFolders}
            </div>
            {recentFolders.map((rp) => {
              const active = selectedPath === rp;
              return (
                <button
                  key={rp}
                  type="button"
                  role="menuitem"
                  title={rp}
                  onClick={() => onSelectFolder(rp)}
                  className={`w-full h-[28px] px-2 rounded-[6px] border-none text-[11.5px] font-medium flex items-center gap-2 cursor-pointer text-left ${
                    active ? "" : "bg-transparent hover:bg-[var(--surface-muted)]"
                  }`}
                  style={{
                    background: active ? "var(--surface-muted)" : undefined,
                    color: "var(--ink-1)",
                  }}
                >
                  <Clock size={12} strokeWidth={1.8} style={{ color: "var(--ink-3)" }} className="shrink-0" />
                  <span className="truncate">{folderBaseName(rp)}</span>
                </button>
              );
            })}
          </>
        )}
        <div
          className="h-px my-1 mx-0.5"
          style={{ background: "var(--line-subtle)" }}
        />
        <button
          type="button"
          role="menuitem"
          onClick={onPickFolder}
          className="w-full h-[30px] px-2 rounded-[6px] border-none bg-transparent hover:bg-[var(--surface-muted)] text-[12px] font-semibold flex items-center gap-2 cursor-pointer text-left"
          style={{ color: "var(--ink-1)" }}
        >
          <Plus size={13} strokeWidth={2} className="shrink-0" />
          <span className="truncate">{t.pickFolder}</span>
        </button>
      </div>
    </header>
  );
};
