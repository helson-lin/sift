import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { isMyGo } from "mygo-runtime";
import { Sift, events, type AppConfig, type DiskVolume, type QuickFolder, type TaskProgress } from "./mygo";
import { MESSAGES, resolveLocale } from "./i18n";
import { CleanList } from "./components/CleanList";
import { FooterDock } from "./components/FooterDock";
import { OnboardingView } from "./components/OnboardingView";
import { OrganizeList } from "./components/OrganizeList";
import { SettingsView } from "./components/SettingsView";
import { ToastBanner } from "./components/shared/ToastBanner";
import { TimeWheel } from "./components/TimeWheel";
import { CategoryBreakdownCard } from "./components/workspace/CategoryBreakdownCard";
import { OrganizeSidebar } from "./components/workspace/OrganizeSidebar";
import { WorkspaceHeader } from "./components/workspace/WorkspaceHeader";
import { useCleanupWorkflow } from "./hooks/useCleanupWorkflow";
import { useOrganizeWorkflow } from "./hooks/useOrganizeWorkflow";
import { useScanWorkflow } from "./hooks/useScanWorkflow";
import { useToast } from "./hooks/useToast";
import { useWatchWorkflow } from "./hooks/useWatchWorkflow";
import { SMART_CHECKUP_PATH, SYSTEM_CACHES_PATH, type AppMode, type CleanCategoryChip } from "./types/clean";
import { formatBytes } from "./utils/format";
import { isWindowsPlatform, usesCustomWindowControls } from "./utils/platform";

const DEFAULT_CONFIG: AppConfig = {
  language: "system",
  theme: "system",
  whitelist: [],
  recentFolders: [],
  rules: {
    installerAgeDays: 14,
    staleFileDays: 90,
    buildArtifactIdleDays: 30,
    oldScreenshotDays: 30,
    largeFileMB: 100,
    duplicateMinKB: 64,
    includeHidden: false,
  },
  watch: {
    configured: true,
    paused: false,
    closeToTray: true,
    notify: true,
    rules: [],
  },
};

export const App: React.FC = () => {
  const [quickFolders, setQuickFolders] = useState<QuickFolder[]>([]);
  const [disks, setDisks] = useState<DiskVolume[]>([]);
  const [homeDir, setHomeDir] = useState<string>("");
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [mode, setMode] = useState<AppMode>("clean");
  const [taskProgress, setTaskProgress] = useState<TaskProgress | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsFocusSection, setSettingsFocusSection] = useState<"watch" | null>(null);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false,
  );

  const rulesDirtyRef = useRef<boolean>(false);
  const resetBeforeScanRef = useRef<() => void>(() => {});
  const disksRef = useRef<DiskVolume[]>([]);
  disksRef.current = disks;
  const homeDirRef = useRef<string>("");
  homeDirRef.current = homeDir;
  const { toast, showToast } = useToast();

  const isWindows = isWindowsPlatform();
  const locale = resolveLocale(config.language);
  const t = MESSAGES[locale];
  const quickCleanLabel = isWindows ? t.winQuickClean : t.systemCaches;
  const isDark =
    config.theme === "dark" || (config.theme === "system" && systemDark);

  const refreshDisks = useCallback(() => {
    void Sift.getDisks()
      .then((d) => setDisks(d))
      .catch(() => {});
  }, []);

  const isRecentEligible = useCallback((p: string) => {
    if (!p || p === SMART_CHECKUP_PATH || p === SYSTEM_CACHES_PATH) return false;
    if (homeDirRef.current && p === homeDirRef.current) return false;
    return !disksRef.current.some((d) => d.path === p);
  }, []);

  const handleScanStart = useCallback(() => {
    setFolderMenuOpen(false);
    resetBeforeScanRef.current();
  }, []);

  const scan = useScanWorkflow({
    isWindows,
    isRecentEligible,
    t,
    showToast,
    setConfig,
    setMode,
    onScanStart: handleScanStart,
  });

  const isSystemCaches = scan.selectedPath === SYSTEM_CACHES_PATH;
  const isDiskScope =
    scan.selectedPath === SMART_CHECKUP_PATH ||
    scan.selectedPath === SYSTEM_CACHES_PATH ||
    (!!homeDir && scan.selectedPath === homeDir) ||
    disks.some((d) => d.path === scan.selectedPath);

  const cleanup = useCleanupWorkflow({
    report: scan.report,
    setReport: scan.setReport,
    selectedPath: scan.selectedPath,
    t,
    showToast,
    setConfig,
    setTaskProgress,
    handleScan: scan.handleScan,
    onTrashComplete: refreshDisks,
  });

  const organize = useOrganizeWorkflow({
    mode,
    selectedPath: scan.selectedPath,
    isSystemCaches: isDiskScope,
    includeHidden: config.rules.includeHidden,
    locale,
    t,
    showToast,
    setTaskProgress,
    handleScan: scan.handleScan,
  });

  const handleOpenWatchedFolder = useCallback(
    (rootPath: string) => {
      setSettingsOpen(false);
      setSettingsFocusSection(null);
      setMode("organize");
      void scan.handleScanRef.current(rootPath);
    },
    [scan.handleScanRef],
  );

  const handleRefreshWatchedFolder = useCallback(
    (rootPath: string) => {
      if (!scan.scanning && !taskProgress && scan.selectedPath === rootPath) {
        void scan.handleScanRef.current(rootPath);
      }
    },
    [scan.scanning, taskProgress, scan.selectedPath, scan.handleScanRef],
  );

  const watch = useWatchWorkflow({
    selectedPath: scan.selectedPath,
    t,
    showToast,
    setConfig,
    onOpenWatchedFolder: handleOpenWatchedFolder,
    onRefreshCurrentFolder: handleRefreshWatchedFolder,
  });

  resetBeforeScanRef.current = () => {
    cleanup.resetCleanupState();
    organize.resetOrganizeState();
  };

  useEffect(() => {
    document.documentElement.classList.toggle("non-darwin", usesCustomWindowControls());
    if (isMyGo() && isWindowsPlatform()) {
      document.documentElement.classList.add("win-css-rounded");
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.lang = locale;
  }, [isDark, locale]);

  useEffect(() => {
    if (!folderMenuOpen) return;
    const onDocClick = () => setFolderMenuOpen(false);
    window.addEventListener("click", onDocClick);
    return () => window.removeEventListener("click", onDocClick);
  }, [folderMenuOpen]);

  // Global Escape key: dismiss popover -> preview drawer -> settings screen
  useEffect(() => {
    const onEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if (folderMenuOpen) {
        e.preventDefault();
        setFolderMenuOpen(false);
      } else if (cleanup.drawerOpen) {
        e.preventDefault();
        cleanup.setDrawerOpen(false);
      } else if (settingsOpen) {
        e.preventDefault();
        setSettingsOpen(false);
        setSettingsFocusSection(null);
        if (rulesDirtyRef.current && scan.selectedPath) {
          rulesDirtyRef.current = false;
          void scan.handleScanRef.current(scan.selectedPath);
        }
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [folderMenuOpen, cleanup.drawerOpen, cleanup.setDrawerOpen, settingsOpen, scan.selectedPath, scan.handleScanRef]);

  // Bootstrap initial folders, disks, persisted config, and undo status (user initiates scan from Disk Home)
  const setUndoStatus = organize.setUndoStatus;
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [folders, cfg, undo, diskList, home] = await Promise.all([
          Sift.getQuickFolders(),
          Sift.getConfig(),
          Sift.getUndoStatus(),
          Sift.getDisks().catch(() => [] as DiskVolume[]),
          Sift.getHomeDir().catch(() => ""),
        ]);
        if (!mounted) return;
        setQuickFolders(folders);
        setConfig(cfg);
        setUndoStatus(undo);
        setDisks(diskList);
        setHomeDir(home);
      } catch (err) {
        if (mounted) showToast(String(err));
      }
    })();

    const offTask = events.taskProgress.on((p) => setTaskProgress(p));
    return () => {
      mounted = false;
      offTask();
    };
  }, [setUndoStatus, showToast]);

  const handlePickFolder = useCallback(async () => {
    setFolderMenuOpen(false);
    try {
      const picked = await Sift.pickFolder({
        title: t.dialogPickTitle,
        message: t.dialogPickMessage,
        buttonLabel: t.dialogPickBtn,
      });
      if (picked) {
        await scan.handleScan(picked);
      }
    } catch (err) {
      showToast(String(err));
    }
  }, [scan.handleScan, showToast, t]);

  const wheelPips = useMemo(() => {
    if (!scan.report) return [];
    if (scan.cleanFilter === "large") {
      return scan.report.largestFiles.map((f) => ({
        days: f.ageDaysModified,
        size: f.size,
        isReview: false,
      }));
    }
    return scan.report.junkCandidates.map((c) => ({
      days: c.ageDaysModified,
      size: c.size,
      isReview: c.safety !== "safe",
    }));
  }, [scan.report, scan.cleanFilter]);

  const deferredCutoff = useDeferredValue(scan.cutoffDays);

  useEffect(() => {
    if (scan.cleanFilter === "large" || scan.cleanFilter === "dup") {
      scan.setCategoryChip(null);
    }
  }, [scan.cleanFilter, scan.setCategoryChip]);

  const categoryChips = useMemo<CleanCategoryChip[]>(() => {
    if (!scan.report || scan.cleanFilter === "large" || scan.cleanFilter === "dup") return [];
    const totals = new Map<string, CleanCategoryChip>();
    for (const c of scan.report.junkCandidates) {
      if (c.ageDaysModified < deferredCutoff) continue;
      if (scan.cleanFilter === "safe" && c.safety !== "safe") continue;
      const key = c.safety !== "safe" && scan.cleanFilter === "all" ? "__review__" : c.category;
      const cur = totals.get(key) ?? { key, bytes: 0, count: 0, isReview: key === "__review__" };
      cur.bytes += c.size;
      cur.count++;
      totals.set(key, cur);
    }
    return Array.from(totals.values()).sort((a, b) => b.bytes - a.bytes);
  }, [scan.report, deferredCutoff, scan.cleanFilter]);

  useEffect(() => {
    if (scan.categoryChip && !categoryChips.some((c) => c.key === scan.categoryChip)) {
      scan.setCategoryChip(null);
    }
  }, [scan.categoryChip, scan.setCategoryChip, categoryChips]);

  const { matchedCount, matchedBytes } = useMemo(() => {
    if (!scan.report) return { matchedCount: 0, matchedBytes: 0 };
    let count = 0;
    let bytes = 0;
    const source =
      scan.cleanFilter === "large" ? scan.report.largestFiles : scan.report.junkCandidates;
    for (const c of source) {
      if (c.ageDaysModified >= scan.cutoffDays) {
        count++;
        bytes += c.size;
      }
    }
    return { matchedCount: count, matchedBytes: bytes };
  }, [scan.report, scan.cleanFilter, scan.cutoffDays]);

  const handleCancelTask = useCallback(() => {
    void Sift.cancelTask();
  }, []);

  const handleUpdateConfig = useCallback(
    async (nextCfg: AppConfig, shouldRescan = false) => {
      setConfig(nextCfg);
      if (shouldRescan) {
        rulesDirtyRef.current = true;
      }
      try {
        const saved = await Sift.saveConfig(nextCfg);
        setConfig(saved);
      } catch (err) {
        showToast(String(err));
      }
    },
    [showToast],
  );

  const handleResetRules = useCallback(async () => {
    try {
      const saved = await Sift.resetRules();
      setConfig(saved);
      rulesDirtyRef.current = true;
      showToast(t.tReset);
    } catch (err) {
      showToast(String(err));
    }
  }, [showToast, t]);

  const handleCloseSettings = useCallback(() => {
    setSettingsOpen(false);
    setSettingsFocusSection(null);
    if (rulesDirtyRef.current && scan.selectedPath) {
      rulesDirtyRef.current = false;
      void scan.handleScan(scan.selectedPath);
    } else {
      rulesDirtyRef.current = false;
      showToast(t.tSaved);
    }
  }, [scan.selectedPath, scan.handleScan, showToast, t]);

  const handlePickWhitelist = useCallback(async () => {
    try {
      const saved = await Sift.pickWhitelistPath({
        title: t.dialogWhitelistTitle,
        buttonLabel: t.dialogWhitelistBtn,
      });
      setConfig(saved);
    } catch (err) {
      showToast(String(err));
    }
  }, [showToast, t]);

  const handleRemoveWhitelist = useCallback(
    async (path: string) => {
      try {
        const saved = await Sift.removeWhitelist(path);
        setConfig(saved);
      } catch (err) {
        showToast(String(err));
      }
    },
    [showToast],
  );

  const handleQuickLook = useCallback((p: string) => {
    void Sift.quickLook(p);
  }, []);

  const handleRevealInFinder = useCallback((p: string) => {
    void Sift.revealInFinder(p);
  }, []);

  const handleSwitchOrganize = useCallback(() => {
    setMode("organize");
    cleanup.setDrawerOpen(false);
  }, [cleanup.setDrawerOpen]);

  const handleToggleFolderMenu = useCallback(() => {
    setFolderMenuOpen((v) => !v);
  }, []);

  const handleOpenSettings = useCallback(() => {
    setFolderMenuOpen(false);
    setSettingsFocusSection(null);
    setSettingsOpen(true);
  }, []);

  const handleOpenWatchSettings = useCallback(() => {
    setFolderMenuOpen(false);
    setSettingsFocusSection("watch");
    setSettingsOpen(true);
  }, []);

  const handleSelectFolder = useCallback(
    (p: string) => {
      void scan.handleScan(p);
    },
    [scan.handleScan],
  );

  const handleScanSystemCaches = useCallback(() => {
    void scan.handleScan(SYSTEM_CACHES_PATH);
  }, [scan.handleScan]);

  const handleRescan = useCallback(() => {
    if (scan.selectedPath) {
      void scan.handleScan(scan.selectedPath);
    }
  }, [scan.selectedPath, scan.handleScan]);

  const handlePickFolderClick = useCallback(() => {
    void handlePickFolder();
  }, [handlePickFolder]);

  const handleStartSmartCheckup = useCallback(() => {
    void scan.handleScan(SMART_CHECKUP_PATH);
  }, [scan.handleScan]);

  const handleToggleDrawerClick = useCallback(() => {
    void cleanup.handleToggleDrawer();
  }, [cleanup.handleToggleDrawer]);

  const handleConfirmTrashClick = useCallback(() => {
    void cleanup.handleConfirmTrash();
  }, [cleanup.handleConfirmTrash]);

  const handleApplyOrganizeClick = useCallback(() => {
    void organize.handleApplyOrganize();
  }, [organize.handleApplyOrganize]);

  const handleUndoLastClick = useCallback(() => {
    void organize.handleUndoLast();
  }, [organize.handleUndoLast]);

  const handleUpdateConfigClick = useCallback(
    (next: AppConfig, rescan?: boolean) => {
      void handleUpdateConfig(next, rescan);
    },
    [handleUpdateConfig],
  );

  const handleResetRulesClick = useCallback(() => {
    void handleResetRules();
  }, [handleResetRules]);

  const handlePickWhitelistClick = useCallback(() => {
    void handlePickWhitelist();
  }, [handlePickWhitelist]);

  const handleRemoveWhitelistClick = useCallback(
    (p: string) => {
      void handleRemoveWhitelist(p);
    },
    [handleRemoveWhitelist],
  );

  const customRecentFolders = useMemo(() => {
    const quickSet = new Set(quickFolders.map((qf) => qf.path));
    return (config.recentFolders ?? []).filter((p) => p && !quickSet.has(p));
  }, [config.recentFolders, quickFolders]);

  const isOnboarding = !scan.selectedPath && !scan.report && !scan.scanning;
  const scanStatusText = scan.scanning
    ? scan.scanProgress?.stage === "hashing"
      ? t.hashingStatus
      : t.scanningStatus(
          scan.scanProgress?.scannedFiles ?? 0,
          formatBytes(scan.scanProgress?.totalBytes ?? 0),
        )
    : "";

  return (
    <div className="relative w-full h-full overflow-clip">
      <ToastBanner text={toast.text} open={toast.open} />

      <div
        className={`d-screen d-screen-main ${settingsOpen ? "pushed" : ""}`}
        aria-hidden={settingsOpen}
        inert={settingsOpen}
      >
        {isOnboarding ? (
          <OnboardingView
            disks={disks}
            homeDir={homeDir}
            quickFolders={quickFolders}
            recentFolders={customRecentFolders}
            watchStatus={watch.watchStatus}
            onStartSmartCheckup={handleStartSmartCheckup}
            onPickFolder={handlePickFolderClick}
            onSelectFolder={handleSelectFolder}
            onScanSystemCaches={handleScanSystemCaches}
            onOpenSettings={handleOpenSettings}
            onOpenWatchSettings={handleOpenWatchSettings}
            t={t}
          />
        ) : (
          <>
            <WorkspaceHeader
              selectedPath={scan.selectedPath}
              isSystemCaches={isSystemCaches}
              quickCleanLabel={quickCleanLabel}
              disks={disks}
              homeDir={homeDir}
              quickFolders={quickFolders}
              recentFolders={customRecentFolders}
              watchStatus={watch.watchStatus}
              folderMenuOpen={folderMenuOpen}
              scanning={scan.scanning}
              busy={!!taskProgress}
              onToggleFolderMenu={handleToggleFolderMenu}
              onSelectFolder={handleSelectFolder}
              onPickFolder={handlePickFolderClick}
              onRescan={handleRescan}
              onOpenSettings={handleOpenSettings}
              onOpenWatchSettings={handleOpenWatchSettings}
              t={t}
            />

            {/* 2px Live Scan Progress Hairline */}
            <div className="h-[2px] w-full overflow-hidden shrink-0">
              {scan.scanning && (
                <div
                  className="h-full w-2/3 animate-pulse"
                  style={{ background: "var(--accent)" }}
                />
              )}
            </div>

            <div className="d-workspace">
              <section className="d-sidebar px-3 pt-3 pb-2.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2.5 px-0.5">
                  <div className="min-w-0">
                    <div className="text-[26px] font-bold tracking-[-0.035em] leading-[1.05] tabular">
                      {scan.scanning
                        ? formatBytes(scan.scanProgress?.totalBytes ?? 0)
                        : mode === "clean"
                          ? formatBytes(
                              cleanup.selectedPaths.size > 0
                                ? cleanup.selectedBytes
                                : scan.cleanFilter === "large"
                                  ? matchedBytes
                                  : scan.report?.summary.safeJunkSize ?? 0,
                            )
                          : t.filesCount(organize.activeOrganizeCount)}
                    </div>
                    <div
                      className="text-[11.5px] mt-1 truncate tabular"
                      style={{ color: "var(--ink-2)" }}
                    >
                      {scan.scanning
                        ? scanStatusText
                        : mode === "clean"
                          ? t.selectedSub(
                              cleanup.selectedPaths.size,
                              formatBytes(scan.report?.summary.totalSize ?? 0),
                            )
                          : t.orgSub(organize.orgPlan?.groups.length ?? 0)}
                    </div>
                  </div>

                  {!isDiskScope && (
                    <div className="d-seg-track shrink-0" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mode === "clean"}
                        className={`d-seg-btn ${mode === "clean" ? "active" : ""}`}
                        onClick={() => {
                          setMode("clean");
                          cleanup.setDrawerOpen(false);
                        }}
                      >
                        {t.clean}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mode === "organize"}
                        className={`d-seg-btn ${mode === "organize" ? "active" : ""}`}
                        onClick={handleSwitchOrganize}
                      >
                        {t.organize}
                      </button>
                    </div>
                  )}
                </div>

                {mode === "clean" ? (
                  <>
                    <TimeWheel
                      cutoffDays={scan.cutoffDays}
                      onChangeDays={scan.handleChangeCutoffDays}
                      pips={wheelPips}
                      matchedCount={matchedCount}
                      matchedBytes={matchedBytes}
                      isDark={isDark}
                      locale={locale}
                      t={t}
                    />
                    <CategoryBreakdownCard
                      chips={categoryChips}
                      activeKey={scan.categoryChip}
                      onToggleChip={scan.setCategoryChip}
                      t={t}
                    />
                  </>
                ) : (
                  <OrganizeSidebar
                    strategy={organize.orgStrategy}
                    onChangeStrategy={organize.setOrgStrategy}
                    organizeDirs={organize.organizeDirs}
                    onToggleOrganizeDirs={organize.handleToggleOrganizeDirs}
                    activeOrganizeCount={organize.activeOrganizeCount}
                    groups={organize.orgPlan?.groups ?? []}
                    t={t}
                  />
                )}
              </section>

              {mode === "clean" ? (
                <CleanList
                  candidates={scan.report?.junkCandidates ?? []}
                  largestFiles={scan.report?.largestFiles ?? []}
                  duplicateGroups={scan.report?.duplicateGroups ?? []}
                  totalFolderSize={scan.report?.summary.totalSize ?? 0}
                  isSystemCaches={isSystemCaches}
                  canOrganize={!isDiskScope}
                  scanning={scan.scanning}
                  scanStatusText={scanStatusText}
                  filter={scan.cleanFilter}
                  onChangeFilter={scan.handleChangeCleanFilter}
                  categoryChips={categoryChips}
                  categoryChip={scan.categoryChip}
                  onChangeCategoryChip={scan.setCategoryChip}
                  cutoffDays={scan.cutoffDays}
                  selectedPaths={cleanup.selectedPaths}
                  onTogglePath={cleanup.handleTogglePath}
                  onToggleRange={cleanup.handleToggleRange}
                  onSwitchDuplicateKeep={cleanup.handleSwitchDuplicateKeep}
                  onSelectMany={cleanup.handleSelectMany}
                  onClearSelection={cleanup.handleClearSelection}
                  onQuickLook={handleQuickLook}
                  onRevealInFinder={handleRevealInFinder}
                  onProtect={cleanup.handleProtect}
                  onResetCutoff={scan.handleResetCutoff}
                  onSwitchOrganize={handleSwitchOrganize}
                  locale={locale}
                  t={t}
                />
              ) : (
                <OrganizeList
                  plan={organize.orgPlan}
                  loading={organize.loadingOrgPlan}
                  excludedPaths={organize.excludedOrgPaths}
                  onToggleExclude={organize.handleToggleExclude}
                  onToggleGroupExclude={organize.handleToggleGroupExclude}
                  onQuickLook={handleQuickLook}
                  onRevealInFinder={handleRevealInFinder}
                  undoStatus={organize.undoStatus}
                  onUndoLast={handleUndoLastClick}
                  busy={!!taskProgress || scan.scanning}
                  t={t}
                />
              )}
            </div>

            <FooterDock
              mode={mode}
              selectedCount={cleanup.selectedPaths.size}
              selectedBytes={cleanup.selectedBytes}
              totalFolderSize={scan.report?.summary.totalSize ?? 0}
              drawerOpen={cleanup.drawerOpen}
              preview={cleanup.cleanupPreview}
              onToggleDrawer={handleToggleDrawerClick}
              onRemoveFromSelection={cleanup.handleRemoveFromSelection}
              onConfirmTrash={handleConfirmTrashClick}
              activeOrganizeCount={organize.activeOrganizeCount}
              onApplyOrganize={handleApplyOrganizeClick}
              scanning={scan.scanning}
              scanProgress={scan.scanProgress}
              onCancelScan={scan.handleCancelScan}
              taskProgress={taskProgress}
              onCancelTask={handleCancelTask}
              trashFailures={cleanup.trashFailures}
              onDismissFailures={cleanup.dismissFailures}
              t={t}
            />
          </>
        )}
      </div>

      <SettingsView
        open={settingsOpen}
        focusSection={settingsFocusSection}
        config={config}
        watchStatus={watch.watchStatus}
        locale={locale}
        onClose={handleCloseSettings}
        onUpdateConfig={handleUpdateConfigClick}
        onResetRules={handleResetRulesClick}
        onPickWhitelist={handlePickWhitelistClick}
        onRemoveWhitelist={handleRemoveWhitelistClick}
        onAddWatchRule={watch.handleAddWatchRule}
        onUpdateWatchRule={watch.handleUpdateWatchRule}
        onRemoveWatchRule={watch.handleRemoveWatchRule}
        onToggleWatchPaused={watch.handleToggleWatchPaused}
        onUndoWatchActivity={watch.handleUndoWatchActivity}
        onClearWatchActivity={watch.handleClearWatchActivity}
        onSetOpenAtLogin={watch.handleSetOpenAtLogin}
        t={t}
      />
    </div>
  );
};

export default App;
