import React, { useLayoutEffect, useRef } from "react";
import { ChevronDown, ChevronLeft, Plus, Shield, X } from "lucide-react";
import type {
  AppConfig,
  WatchActivityEntry,
  WatchRule,
  WatchStatusSnapshot,
} from "../mygo";
import {
  SUPPORTED_LOCALES,
  detectSystemLocale,
  getLocaleNativeName,
  normalizeLangPreference,
  type Locale,
  type Messages,
} from "../i18n";
import { compactHomePath } from "../utils/format";
import { WatchSettingsSection } from "./settings/WatchSettingsSection";
import { WindowControls } from "./WindowControls";

interface SettingsViewProps {
  open: boolean;
  focusSection?: "watch" | null;
  config: AppConfig;
  watchStatus: WatchStatusSnapshot;
  locale: Locale;
  onClose: () => void;
  onUpdateConfig: (next: AppConfig, rescan?: boolean) => void;
  onResetRules: () => void;
  onPickWhitelist: () => void;
  onRemoveWhitelist: (path: string) => void;
  onAddWatchRule: () => void;
  onUpdateWatchRule: (rule: WatchRule) => void;
  onRemoveWatchRule: (ruleID: string) => void;
  onToggleWatchPaused: (paused: boolean) => void;
  onUndoWatchActivity: (entry: WatchActivityEntry) => void;
  onClearWatchActivity: () => void;
  onSetOpenAtLogin: (enabled: boolean) => void;
  t: Messages;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  open,
  focusSection,
  config,
  watchStatus,
  locale,
  onClose,
  onUpdateConfig,
  onResetRules,
  onPickWhitelist,
  onRemoveWhitelist,
  onAddWatchRule,
  onUpdateWatchRule,
  onRemoveWatchRule,
  onToggleWatchPaused,
  onUndoWatchActivity,
  onClearWatchActivity,
  onSetOpenAtLogin,
  t,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);

  useLayoutEffect(() => {
    const container = scrollRef.current;
    if (!open || !container) {
      wasOpenRef.current = false;
      return;
    }

    const justOpened = !wasOpenRef.current;
    wasOpenRef.current = true;

    if (focusSection === "watch") {
      const target = container.querySelector<HTMLElement>("#sift-watch-section");
      if (!target) return;
      const topPadding = parseFloat(window.getComputedStyle(container).paddingTop) || 12;
      const top = Math.max(
        0,
        target.getBoundingClientRect().top -
          container.getBoundingClientRect().top +
          container.scrollTop -
          topPadding,
      );
      if (justOpened) {
        container.scrollTop = top;
      } else {
        container.scrollTo({ top, behavior: "smooth" });
      }
      return;
    }

    if (justOpened) {
      container.scrollTop = 0;
    }
  }, [open, focusSection]);
  const updateRule = <K extends keyof AppConfig["rules"]>(
    key: K,
    val: AppConfig["rules"][K],
  ) => {
    onUpdateConfig(
      {
        ...config,
        rules: { ...config.rules, [key]: val },
      },
      true,
    );
  };

  const ruleRows: Array<{
    key: Exclude<keyof AppConfig["rules"], "includeHidden">;
    label: [string, string];
    step: number;
    min: number;
    unit: string;
  }> = [
    { key: "installerAgeDays", label: t.rInstaller, step: 7, min: 1, unit: t.unitDays },
    { key: "buildArtifactIdleDays", label: t.rBuild, step: 15, min: 7, unit: t.unitDays },
    { key: "oldScreenshotDays", label: t.rShot, step: 15, min: 7, unit: t.unitDays },
    { key: "staleFileDays", label: t.rStale, step: 30, min: 30, unit: t.unitDays },
    { key: "largeFileMB", label: t.rLarge, step: 50, min: 50, unit: "MB" },
    { key: "duplicateMinKB", label: t.rDup, step: 32, min: 16, unit: "KB" },
  ];

  return (
    <>
      <div
        className={`d-settings-scrim ${open ? "open" : ""}`}
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        className={`d-screen d-screen-settings ${open ? "open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={t.settingsTitle}
        aria-hidden={!open}
        inert={!open}
      >
        {/* Integrated Native Header: Narrow Push-Slide Back / Wide Drawer Close + Title + Reset */}
        <header className="d-topbar relative">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              className="d-btn d-btn-ghost icon-only shrink-0"
              onClick={onClose}
              title={t.back}
              aria-label={t.back}
            >
              <ChevronLeft size={16} strokeWidth={2} className="min-[780px]:hidden" />
              <X size={15} strokeWidth={2} className="hidden min-[780px]:block" />
            </button>

            <span
              className="pointer-events-none absolute left-1/2 -translate-x-1/2 min-[780px]:static min-[780px]:translate-x-0 text-[13px] font-semibold tracking-[-0.01em] truncate"
              style={{ color: "var(--ink-1)" }}
            >
              {t.settingsTitle}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button type="button" className="d-btn d-btn-ghost" onClick={onResetRules}>
              {t.reset}
            </button>
            <WindowControls t={t} />
          </div>
        </header>

        {/* Body */}
        <div ref={scrollRef} className="d-scroll flex-1 p-3 min-[780px]:px-4 min-[780px]:py-4">
          <div className="w-full max-w-[480px] mx-auto flex flex-col gap-3.5">
        {/* General & Safety */}
        <section>
          <div
            className="flex justify-between items-center text-[11px] font-semibold px-1 pb-1.5"
            style={{ color: "var(--ink-2)" }}
          >
            <span>{t.secGeneral}</span>
          </div>
          <div className="d-group-card">
            {/* Language */}
            <div
              className="min-h-[42px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-[12px]"
              style={{ borderBottom: "1px solid var(--line-subtle)" }}
            >
              <label htmlFor="sift-lang-select" className="flex-1 min-w-0 font-medium truncate">
                {t.langLabel}
              </label>
              <div className="d-select-wrap w-[200px] shrink-0">
                <select
                  id="sift-lang-select"
                  className="d-select"
                  value={normalizeLangPreference(config.language)}
                  onChange={(e) =>
                    onUpdateConfig({ ...config, language: e.target.value }, false)
                  }
                >
                  <option value="system">
                    {t.langSystem(getLocaleNativeName(detectSystemLocale()))}
                  </option>
                  {SUPPORTED_LOCALES.map((loc) => (
                    <option key={loc.code} value={loc.code}>
                      {loc.nativeLabel}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={13}
                  strokeWidth={1.85}
                  aria-hidden="true"
                  className="pointer-events-none absolute right-2.5"
                  style={{ color: "var(--ink-2)" }}
                />
              </div>
            </div>

            {/* Appearance */}
            <div
              className="min-h-[42px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-[12px]"
              style={{ borderBottom: "1px solid var(--line-subtle)" }}
            >
              <div className="flex-1 min-w-0 font-medium">{t.appearLabel}</div>
              <div className="d-seg-track three w-[200px]" role="group" aria-label={t.appearLabel}>
                {(
                  [
                    ["system", t.auto],
                    ["light", t.light],
                    ["dark", t.dark],
                  ] as const
                ).map(([theme, lbl]) => (
                  <button
                    key={theme}
                    type="button"
                    aria-pressed={config.theme === theme}
                    onClick={() => onUpdateConfig({ ...config, theme }, false)}
                    className={`d-seg-btn px-1 ${config.theme === theme ? "active" : ""}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            </div>

            {/* Deletion Safety Policy */}
            <div className="min-h-[42px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-[12px]">
              <div className="flex-1 min-w-0">
                <div className="font-medium">{t.delPolicy[0]}</div>
                <div
                  className="text-[10.5px] leading-snug mt-0.5"
                  style={{ color: "var(--ink-3)" }}
                >
                  {t.delPolicy[1]}
                </div>
              </div>
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                style={{
                  background: "var(--emerald-soft)",
                  color: "var(--emerald)",
                }}
              >
                {t.trashOnly}
              </span>
            </div>
          </div>
        </section>

        {/* Background Auto-Organize */}
        <WatchSettingsSection
          config={config}
          watchStatus={watchStatus}
          locale={locale}
          onUpdateConfig={onUpdateConfig}
          onAddRule={onAddWatchRule}
          onUpdateRule={onUpdateWatchRule}
          onRemoveRule={onRemoveWatchRule}
          onTogglePaused={onToggleWatchPaused}
          onUndoActivity={onUndoWatchActivity}
          onClearActivity={onClearWatchActivity}
          onSetOpenAtLogin={onSetOpenAtLogin}
          t={t}
        />

        {/* Analysis Rules */}
        <section>
          <div
            className="flex justify-between items-center text-[11px] font-semibold px-1 pb-1.5"
            style={{ color: "var(--ink-2)" }}
          >
            <span>{t.secRules}</span>
            <span style={{ color: "var(--ink-3)" }}>{t.secInstant}</span>
          </div>
          <div className="d-group-card">
            {ruleRows.map((r) => (
              <div
                key={r.key}
                className="min-h-[42px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-[12px]"
                style={{ borderBottom: "1px solid var(--line-subtle)" }}
              >
                <div className="flex-1 min-w-0">
                  <div className="font-medium">{r.label[0]}</div>
                  <div
                    className="text-[10.5px] leading-snug mt-0.5"
                    style={{ color: "var(--ink-3)" }}
                  >
                    {r.label[1]}
                  </div>
                </div>
                <div className="d-stepper">
                  <button
                    type="button"
                    className="d-step-btn"
                    aria-label={`− ${r.label[0]}`}
                    onClick={() =>
                      updateRule(r.key, Math.max(r.min, config.rules[r.key] - r.step))
                    }
                  >
                    −
                  </button>
                  <span className="d-step-val tabular">
                    {config.rules[r.key]}
                    {r.unit}
                  </span>
                  <button
                    type="button"
                    className="d-step-btn"
                    aria-label={`+ ${r.label[0]}`}
                    onClick={() => updateRule(r.key, config.rules[r.key] + r.step)}
                  >
                    +
                  </button>
                </div>
              </div>
            ))}

            {/* Include hidden files toggle */}
            <div className="min-h-[42px] px-2.5 py-2 flex items-center justify-between gap-2.5 text-[12px]">
              <div className="flex-1 min-w-0">
                <div className="font-medium">{t.rHidden[0]}</div>
                <div
                  className="text-[10.5px] leading-snug mt-0.5"
                  style={{ color: "var(--ink-3)" }}
                >
                  {t.rHidden[1]}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-label={t.rHidden[0]}
                aria-checked={config.rules.includeHidden}
                onClick={() => updateRule("includeHidden", !config.rules.includeHidden)}
                className={`d-switch ${config.rules.includeHidden ? "on" : ""}`}
              />
            </div>
          </div>
        </section>

        {/* Whitelist Protection */}
        <section>
          <div
            className="flex justify-between items-center text-[11px] font-semibold px-1 pb-1.5"
            style={{ color: "var(--ink-2)" }}
          >
            <span>{t.secWhitelist(config.whitelist.length)}</span>
            <button
              type="button"
              className="d-btn d-btn-secondary sub"
              onClick={onPickWhitelist}
            >
              <Plus size={12} strokeWidth={2} />
              <span>{t.addFolder}</span>
            </button>
          </div>
          <div className="d-group-card">
            {config.whitelist.length === 0 ? (
              <div
                className="min-h-[40px] px-3 py-2 flex items-center justify-center text-center text-[11.5px]"
                style={{
                  color: "var(--ink-3)",
                  borderBottom: "1px solid var(--line-subtle)",
                }}
              >
                {t.wlEmpty}
              </div>
            ) : (
              config.whitelist.map((p) => (
                <div
                  key={p}
                  className="min-h-[38px] px-2.5 py-1.5 flex items-center justify-between gap-2 text-[12px]"
                  style={{ borderBottom: "1px solid var(--line-subtle)" }}
                >
                  <span
                    className="font-mono-ui text-[11px] truncate flex-1 min-w-0"
                    title={p}
                  >
                    {compactHomePath(p)}
                  </span>
                  <button
                    type="button"
                    className="d-btn d-btn-ghost sub icon-only"
                    onClick={() => onRemoveWhitelist(p)}
                    aria-label={`${t.remove} ${p}`}
                  >
                    <X size={12} strokeWidth={2} />
                  </button>
                </div>
              ))
            )}
            <div
              className="min-h-[38px] px-2.5 py-2 flex items-center justify-between gap-2"
              style={{ background: "var(--win-bg)" }}
            >
              <span className="text-[10.5px] truncate" style={{ color: "var(--ink-2)" }}>
                {t.wlBuiltin}
              </span>
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0"
                style={{
                  background: "var(--emerald-soft)",
                  color: "var(--emerald)",
                }}
              >
                <Shield size={10} strokeWidth={2.2} />
                {t.wlEnabled}
              </span>
            </div>
          </div>
        </section>
        </div>
      </div>

      {/* Footer */}
      <footer
        className="h-[56px] px-3 min-[780px]:px-4 flex items-center shrink-0"
        style={{
          borderTop: "1px solid var(--line-subtle)",
          background: "var(--surface)",
        }}
      >
        <div className="w-full max-w-[480px] mx-auto flex items-center justify-between gap-2">
          <span className="text-[11px] truncate" style={{ color: "var(--ink-3)" }}>
            {t.settingsSavedNote}
          </span>
          <button type="button" className="d-btn d-btn-primary" onClick={onClose}>
            {t.done}
          </button>
        </div>
      </footer>
    </div>
    </>
  );
};
