import React from "react";
import { ArrowRight, Plus, RotateCcw, X } from "lucide-react";
import type {
  AppConfig,
  WatchActivityEntry,
  WatchRule,
  WatchStatusSnapshot,
} from "../../mygo";
import type { Locale, Messages } from "../../i18n";
import { compactHomePath, folderBaseName } from "../../utils/format";
import { isWindowsPlatform } from "../../utils/platform";

interface WatchSettingsSectionProps {
  config: AppConfig;
  watchStatus: WatchStatusSnapshot;
  locale: Locale;
  onUpdateConfig: (next: AppConfig, rescan?: boolean) => void;
  onAddRule: () => void;
  onUpdateRule: (rule: WatchRule) => void;
  onRemoveRule: (ruleID: string) => void;
  onTogglePaused: (paused: boolean) => void;
  onUndoActivity: (entry: WatchActivityEntry) => void;
  onClearActivity: () => void;
  onSetOpenAtLogin: (enabled: boolean) => void;
  t: Messages;
}

function formatActivityTime(iso: string, locale: Locale): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: "2-digit",
      minute: "2-digit",
    }).format(date);
  } catch {
    return "";
  }
}

export const WatchSettingsSection: React.FC<WatchSettingsSectionProps> = ({
  config,
  watchStatus,
  locale,
  onUpdateConfig,
  onAddRule,
  onUpdateRule,
  onRemoveRule,
  onTogglePaused,
  onUndoActivity,
  onClearActivity,
  onSetOpenAtLogin,
  t,
}) => {
  const isWindows = isWindowsPlatform();
  const watchCfg = config.watch;
  const closeToTrayCopy = isWindows ? t.watchCloseToTrayWin : t.watchCloseToTrayMac;
  const hasRules = watchCfg.rules.length > 0;
  const isWatching = hasRules && !watchCfg.paused && watchStatus.activeCount > 0;

  const badgeLabel = watchCfg.paused && hasRules
    ? t.watchStatusPaused
    : isWatching
      ? t.watchStatusActive(watchStatus.activeCount)
      : t.watchStatusIdle;

  const badgeBg = watchCfg.paused && hasRules
    ? "var(--amber-soft)"
    : isWatching
      ? "var(--emerald-soft)"
      : "var(--surface-muted)";

  const badgeColor = watchCfg.paused && hasRules
    ? "var(--amber)"
    : isWatching
      ? "var(--emerald)"
      : "var(--ink-2)";

  const ruleStatusMap = new Map(watchStatus.rules.map((rs) => [rs.ruleId, rs]));
  const visibleActivity = watchStatus.recentActivity.slice(0, 10);

  return (
    <section id="sift-watch-section" className="flex flex-col gap-3.5">
      {/* Global Background Behavior */}
      <div>
        <div
          className="flex justify-between items-center text-[11px] font-semibold px-1 pb-1.5 gap-2"
          style={{ color: "var(--ink-2)" }}
        >
          <span className="truncate">{t.secWatch}</span>
          <span
            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
            style={{ background: badgeBg, color: badgeColor }}
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ background: badgeColor }}
            />
            {badgeLabel}
          </span>
        </div>

        <div className="d-group-card">
          {hasRules && (
            <div
              className="min-h-[42px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-[12px]"
              style={{ borderBottom: "1px solid var(--line-subtle)" }}
            >
              <div className="flex-1 min-w-0">
                <div className="font-medium">{t.watchPausedToggle[0]}</div>
                <div
                  className="text-[10.5px] leading-snug mt-0.5"
                  style={{ color: "var(--ink-3)" }}
                >
                  {t.watchPausedToggle[1]}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-label={t.watchPausedToggle[0]}
                aria-checked={!watchCfg.paused}
                onClick={() => onTogglePaused(!watchCfg.paused)}
                className={`d-switch ${!watchCfg.paused ? "on" : ""}`}
              />
            </div>
          )}

          {/* Hide to menu bar / tray on close */}
          <div
            className="min-h-[42px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-[12px]"
            style={{ borderBottom: "1px solid var(--line-subtle)" }}
          >
            <div className="flex-1 min-w-0">
              <div className="font-medium">{closeToTrayCopy[0]}</div>
              <div
                className="text-[10.5px] leading-snug mt-0.5"
                style={{ color: "var(--ink-3)" }}
              >
                {closeToTrayCopy[1]}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-label={closeToTrayCopy[0]}
              aria-checked={watchCfg.closeToTray}
              onClick={() =>
                onUpdateConfig(
                  {
                    ...config,
                    watch: { ...watchCfg, closeToTray: !watchCfg.closeToTray },
                  },
                  false,
                )
              }
              className={`d-switch ${watchCfg.closeToTray ? "on" : ""}`}
            />
          </div>

          {/* Launch at login */}
          <div
            className="min-h-[42px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-[12px]"
            style={{ borderBottom: "1px solid var(--line-subtle)" }}
          >
            <div className="flex-1 min-w-0">
              <div className="font-medium">{t.watchOpenAtLogin[0]}</div>
              <div
                className="text-[10.5px] leading-snug mt-0.5"
                style={{ color: "var(--ink-3)" }}
              >
                {t.watchOpenAtLogin[1]}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-label={t.watchOpenAtLogin[0]}
              aria-checked={watchStatus.openAtLogin}
              onClick={() => onSetOpenAtLogin(!watchStatus.openAtLogin)}
              className={`d-switch ${watchStatus.openAtLogin ? "on" : ""}`}
            />
          </div>

          {/* Desktop notifications */}
          <div className="min-h-[42px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-[12px]">
            <div className="flex-1 min-w-0">
              <div className="font-medium">{t.watchNotify[0]}</div>
              <div
                className="text-[10.5px] leading-snug mt-0.5"
                style={{ color: "var(--ink-3)" }}
              >
                {t.watchNotify[1]}
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-label={t.watchNotify[0]}
              aria-checked={watchCfg.notify}
              onClick={() =>
                onUpdateConfig(
                  {
                    ...config,
                    watch: { ...watchCfg, notify: !watchCfg.notify },
                  },
                  false,
                )
              }
              className={`d-switch ${watchCfg.notify ? "on" : ""}`}
            />
          </div>
        </div>
      </div>

      {/* Watched Folders */}
      <div>
        <div
          className="flex justify-between items-center text-[11px] font-semibold px-1 pb-1.5 gap-2"
          style={{ color: "var(--ink-2)" }}
        >
          <span className="truncate">{t.watchFoldersTitle(watchCfg.rules.length)}</span>
          <button
            type="button"
            className="d-btn d-btn-secondary sub shrink-0"
            onClick={onAddRule}
          >
            <Plus size={12} strokeWidth={2} />
            <span>{t.addFolder}</span>
          </button>
        </div>

        <div className="d-group-card">
          {watchCfg.rules.length === 0 ? (
            <div
              className="min-h-[48px] px-3 py-2.5 flex items-center justify-center text-center text-[11px] leading-relaxed"
              style={{ color: "var(--ink-3)" }}
            >
              {t.watchFoldersEmpty}
            </div>
          ) : (
            watchCfg.rules.map((rule, idx) => {
              const st = ruleStatusMap.get(rule.id);
              const hasError = !!st?.lastError;
              const isRuleRunning = rule.enabled && !watchCfg.paused && !!st?.active && !hasError;
              const statusText = hasError
                ? t.watchRuleUnavailable
                : !rule.enabled
                  ? t.watchRuleOff
                  : watchCfg.paused
                    ? t.watchRulePaused
                    : isRuleRunning
                      ? t.watchRuleActive
                      : t.watchStatusIdle;
              const dotColor = hasError
                ? "var(--danger)"
                : !rule.enabled
                  ? "var(--ink-3)"
                  : watchCfg.paused
                    ? "var(--amber)"
                    : isRuleRunning
                      ? "var(--emerald)"
                      : "var(--ink-3)";

              return (
                <div
                  key={rule.id}
                  className="px-2.5 py-2.5 flex flex-col gap-2 text-[12px]"
                  style={{
                    borderBottom:
                      idx < watchCfg.rules.length - 1
                        ? "1px solid var(--line-subtle)"
                        : undefined,
                  }}
                >
                  {/* Folder Header Row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ background: dotColor }}
                        />
                        <span className="font-semibold truncate" title={rule.path}>
                          {folderBaseName(rule.path)}
                        </span>
                        <span
                          className="text-[10px] font-medium shrink-0"
                          style={{ color: dotColor }}
                        >
                          {statusText}
                        </span>
                      </div>
                      <div
                        className="font-mono-ui text-[10px] truncate mt-0.5 pl-3.5"
                        style={{ color: "var(--ink-3)" }}
                        title={rule.path}
                      >
                        {compactHomePath(rule.path)}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        role="switch"
                        aria-label={`${folderBaseName(rule.path)} ${t.watchRuleActive}`}
                        aria-checked={rule.enabled}
                        onClick={() => onUpdateRule({ ...rule, enabled: !rule.enabled })}
                        className={`d-switch ${rule.enabled ? "on" : ""}`}
                      />
                      <button
                        type="button"
                        className="d-btn d-btn-ghost sub icon-only"
                        aria-label={`${t.remove} ${rule.path}`}
                        onClick={() => onRemoveRule(rule.id)}
                      >
                        <X size={12} strokeWidth={2} />
                      </button>
                    </div>
                  </div>

                  {hasError && (
                    <div
                      className="rounded-[6px] px-2 py-1 text-[10.5px] truncate"
                      style={{
                        background: "var(--danger-soft)",
                        color: "var(--danger)",
                      }}
                      title={st?.lastError}
                    >
                      {st?.lastError}
                    </div>
                  )}

                  {/* Mode Selector (Auto vs Notify) */}
                  <div className="d-seg-track grid w-full" role="group" aria-label={folderBaseName(rule.path)}>
                    {(
                      [
                        ["auto", t.watchModeAuto],
                        ["notify", t.watchModeNotify],
                      ] as const
                    ).map(([modeVal, lbl]) => (
                      <button
                        key={modeVal}
                        type="button"
                        aria-pressed={rule.mode === modeVal}
                        onClick={() => onUpdateRule({ ...rule, mode: modeVal })}
                        className={`d-seg-btn px-2 ${rule.mode === modeVal ? "active" : ""}`}
                      >
                        <span className="truncate">{lbl}</span>
                      </button>
                    ))}
                  </div>

                  {/* Strategy Selector */}
                  <div className="d-seg-track three w-full" role="group" aria-label={t.orgStrategyTitle}>
                    {(
                      [
                        ["by_type", t.byType],
                        ["by_date", t.byDate],
                        ["hybrid", t.hybrid],
                      ] as const
                    ).map(([stratVal, lbl]) => (
                      <button
                        key={stratVal}
                        type="button"
                        aria-pressed={rule.strategy === stratVal}
                        onClick={() => onUpdateRule({ ...rule, strategy: stratVal })}
                        className={`d-seg-btn px-1 ${rule.strategy === stratVal ? "active" : ""}`}
                      >
                        <span className="truncate">{lbl}</span>
                      </button>
                    ))}
                  </div>

                  {/* Delay + Include Dirs */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px]" style={{ color: "var(--ink-2)" }}>
                        {t.watchDelay}
                      </span>
                      <div className="d-stepper">
                        <button
                          type="button"
                          className="d-step-btn"
                          aria-label={`− ${t.watchDelay}`}
                          onClick={() =>
                            onUpdateRule({
                              ...rule,
                              delaySeconds: Math.max(2, rule.delaySeconds - 5),
                            })
                          }
                        >
                          −
                        </button>
                        <span className="d-step-val tabular">
                          {rule.delaySeconds}
                          {t.watchUnitSec}
                        </span>
                        <button
                          type="button"
                          className="d-step-btn"
                          aria-label={`+ ${t.watchDelay}`}
                          onClick={() =>
                            onUpdateRule({
                              ...rule,
                              delaySeconds: Math.min(300, rule.delaySeconds + 5),
                            })
                          }
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.organizeDirs}
                      onClick={() =>
                        onUpdateRule({ ...rule, organizeDirs: !rule.organizeDirs })
                      }
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium bg-transparent border-none p-0 cursor-pointer"
                      style={{ color: "var(--ink-2)" }}
                    >
                      <span className={`d-chk ${rule.organizeDirs ? "on" : ""}`}>
                        {rule.organizeDirs ? "✓" : ""}
                      </span>
                      <span>{t.orgIncludeDirs}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Recent Auto-Organize Activity */}
      {visibleActivity.length > 0 && (
        <div>
          <div
            className="flex justify-between items-center text-[11px] font-semibold px-1 pb-1.5 gap-2"
            style={{ color: "var(--ink-2)" }}
          >
            <span className="truncate">{t.watchActivityTitle}</span>
            <button
              type="button"
              className="d-btn d-btn-ghost sub shrink-0"
              onClick={onClearActivity}
            >
              {t.watchActivityClear}
            </button>
          </div>

          <div className="d-group-card">
            {visibleActivity.map((entry, idx) => {
              const timeStr = formatActivityTime(entry.timestamp, locale);
              return (
                <div
                  key={entry.id}
                  className="px-2.5 py-2 flex items-center justify-between gap-2 text-[11.5px]"
                  style={{
                    borderBottom:
                      idx < visibleActivity.length - 1
                        ? "1px solid var(--line-subtle)"
                        : undefined,
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="font-medium truncate"
                        style={{ color: "var(--ink-1)" }}
                        title={entry.sourcePath}
                      >
                        {entry.sourceName}
                      </span>
                      {timeStr && (
                        <span
                          className="text-[10px] tabular shrink-0"
                          style={{ color: "var(--ink-3)" }}
                        >
                          {timeStr}
                        </span>
                      )}
                    </div>
                    <div
                      className="flex items-center gap-1 text-[10.5px] mt-0.5 truncate"
                      style={{ color: "var(--ink-3)" }}
                    >
                      {entry.mode === "notify" ? (
                        <span
                          className="inline-flex items-center px-1.5 py-0.2 rounded-[4px] text-[10px] font-medium"
                          style={{
                            background: "var(--amber-soft)",
                            color: "var(--amber)",
                          }}
                        >
                          {t.watchActivityNotifyTag}
                        </span>
                      ) : (
                        <>
                          <ArrowRight size={10} strokeWidth={2} className="shrink-0" />
                          <span className="font-mono-ui truncate" title={entry.targetPath}>
                            {entry.targetRel}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {entry.mode === "auto" &&
                    (entry.undone ? (
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0"
                        style={{
                          background: "var(--surface-muted)",
                          color: "var(--ink-3)",
                        }}
                      >
                        {t.watchActivityUndone}
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="d-btn d-btn-secondary sub shrink-0"
                        onClick={() => onUndoActivity(entry)}
                      >
                        <RotateCcw size={11} strokeWidth={1.9} />
                        <span>{t.watchActivityUndo}</span>
                      </button>
                    ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
};
