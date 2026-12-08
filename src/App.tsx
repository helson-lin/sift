import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  Clock,
  Folder,
  HardDrive,
  Plus,
  RefreshCw,
  Settings,
} from "lucide-react";
import {
  Sift,
  events,
  type AppConfig,
  type CleanupPreview,
  type OrganizePlan,
  type QuickFolder,
  type ScanProgress,
  type ScanReport,
  type TaskProgress,
  type TrashItemResult,
  type UndoStatus,
} from "./mygo";
import { MESSAGES, resolveLocale } from "./i18n";
import { CleanList, type CleanCategoryChip, type CleanFilter } from "./components/CleanList";
import { FooterDock } from "./components/FooterDock";
import { OnboardingView } from "./components/OnboardingView";
import { OrganizeList } from "./components/OrganizeList";
import { SettingsView } from "./components/SettingsView";
import { TimeWheel } from "./components/TimeWheel";
import { WindowControls, isWindowsPlatform, usesCustomWindowControls } from "./components/WindowControls";
import { folderBaseName, formatBytes } from "./utils/format";

type AppMode = "clean" | "organize";
type OrganizeStrategy = "by_type" | "by_date" | "hybrid";

const SYSTEM_CACHES_PATH = "@system-caches";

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
};

export const App: React.FC = () => {
  const [quickFolders, setQuickFolders] = useState<QuickFolder[]>([]);
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [report, setReport] = useState<ScanReport | null>(null);

  const [mode, setMode] = useState<AppMode>("clean");

  useEffect(() => {
    document.documentElement.classList.toggle("non-darwin", usesCustomWindowControls());
  }, []);
  const [cleanFilter, setCleanFilter] = useState<CleanFilter>("all");
  const [categoryChip, setCategoryChip] = useState<string | null>(null);
  const [cutoffDays, setCutoffDays] = useState<number>(30);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());

  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<ScanProgress | null>(null);
  const [taskProgress, setTaskProgress] = useState<TaskProgress | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cleanupPreview, setCleanupPreview] = useState<CleanupPreview | null>(null);
  const [trashFailures, setTrashFailures] = useState<TrashItemResult[]>([]);

  const [orgStrategy, setOrgStrategy] = useState<OrganizeStrategy>("by_type");
  const [organizeDirs, setOrganizeDirs] = useState(false);
  const [orgPlan, setOrgPlan] = useState<OrganizePlan | null>(null);
  const [loadingOrgPlan, setLoadingOrgPlan] = useState(false);
  const [excludedOrgPaths, setExcludedOrgPaths] = useState<Set<string>>(new Set());
  const [undoStatus, setUndoStatus] = useState<UndoStatus | null>(null);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-color-scheme: dark)").matches
      : false,
  );
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const previewReqIdRef = useRef<number>(0);
  const rulesDirtyRef = useRef<boolean>(false);

  const isSystemCaches = selectedPath === SYSTEM_CACHES_PATH;
  const isWindows = isWindowsPlatform();
  const locale = resolveLocale(config.language);
  const t = MESSAGES[locale];
  const quickCleanLabel = isWindows ? t.winQuickClean : t.systemCaches;
  const isDark =
    config.theme === "dark" || (config.theme === "system" && systemDark);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Sync system dark mode preference
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  // Apply root dark class & document lang
  useEffect(() => {
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.lang = locale;
  }, [isDark, locale]);

  // Close folder popover on outside click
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
      } else if (drawerOpen) {
        e.preventDefault();
        setDrawerOpen(false);
      } else if (settingsOpen) {
        e.preventDefault();
        setSettingsOpen(false);
        if (rulesDirtyRef.current && selectedPath) {
          rulesDirtyRef.current = false;
          void handleScanRef.current(selectedPath);
        }
      }
    };
    window.addEventListener("keydown", onEsc);
    return () => window.removeEventListener("keydown", onEsc);
  }, [folderMenuOpen, drawerOpen, settingsOpen, selectedPath]);

  const handleScan = useCallback(
    async (targetPath: string) => {
      if (!targetPath) return;
      setSelectedPath(targetPath);
      setFolderMenuOpen(false);
      setDrawerOpen(false);
      setCleanupPreview(null);
      setTrashFailures([]);
      setSelectedPaths(new Set());
      setCategoryChip(null);
      setOrgPlan(null);
      setExcludedOrgPaths(new Set());
      setScanning(true);
      setScanProgress({
        stage: "scanning",
        scannedFiles: 0,
        scannedDirs: 0,
        totalBytes: 0,
        currentPath: targetPath,
      });

      try {
        const isCaches = targetPath === SYSTEM_CACHES_PATH;
        if (isCaches) {
          setMode("clean");
        }
        const res = isCaches
          ? await Sift.scanSystemCaches()
          : await Sift.scanFolder({ path: targetPath });
        setReport(res);
        if (!isCaches) {
          setConfig((prev) => {
            const nextRecent = [
              targetPath,
              ...(prev.recentFolders ?? []).filter((p) => p !== targetPath),
            ].slice(0, 5);
            return { ...prev, recentFolders: nextRecent };
          });
        }

        if (isCaches) {
          setCleanFilter("all");
          setCutoffDays(0);
        } else if (res.junkCandidates.length === 0 && res.largestFiles.length > 0) {
          // If no rigid junk rules matched, immediately surface Large Files so the folder is still actionable
          setCleanFilter("large");
          setCutoffDays(0);
        } else {
          setCleanFilter("all");
          const hasOver30 = res.junkCandidates.some((c) => c.ageDaysModified >= 30);
          setCutoffDays(hasOver30 ? 30 : 0);
        }

        showToast(
          t.tScanDone(res.summary.totalFiles, formatBytes(res.summary.safeJunkSize)),
        );
      } catch (err) {
        const msg = String(err);
        if (msg.includes("canceled")) {
          showToast(t.tCanceled);
        } else {
          showToast(msg);
        }
      } finally {
        setScanning(false);
        setScanProgress(null);
      }
    },
    [showToast, t],
  );

  // Stable ref for event listeners so we never re-subscribe on language/state changes
  const handleScanRef = useRef(handleScan);
  useEffect(() => {
    handleScanRef.current = handleScan;
  }, [handleScan]);

  // Bootstrap initial folders, persisted config, undo status & native event streams ONCE
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [folders, cfg, undo] = await Promise.all([
          Sift.getQuickFolders(),
          Sift.getConfig(),
          Sift.getUndoStatus(),
        ]);
        if (!mounted) return;
        setQuickFolders(folders);
        setConfig(cfg);
        setUndoStatus(undo);
      } catch (err) {
        if (mounted) showToast(String(err));
      }
    })();

    const offScan = events.scanProgress.on((p) => setScanProgress(p));
    const offTask = events.taskProgress.on((p) => setTaskProgress(p));
    const offDrop = events.folderDropped.on((droppedPath) => {
      if (droppedPath) {
        void handleScanRef.current(droppedPath);
      }
    });

    return () => {
      mounted = false;
      offScan();
      offTask();
      offDrop();
    };
  }, [showToast]);

  // Generate organize dry-run plan when entering organize mode or changing strategy
  useEffect(() => {
    if (mode !== "organize" || !selectedPath || isSystemCaches) return;
    let cancelled = false;
    setLoadingOrgPlan(true);
    setExcludedOrgPaths(new Set());

    (async () => {
      try {
        const plan = await Sift.generateOrganizePlan({
          rootPath: selectedPath,
          strategy: orgStrategy,
          includeHidden: config.rules.includeHidden,
          organizeDirs,
          language: locale,
        });
        if (!cancelled) setOrgPlan(plan);
      } catch (err) {
        if (!cancelled) showToast(String(err));
      } finally {
        if (!cancelled) setLoadingOrgPlan(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [mode, selectedPath, orgStrategy, organizeDirs, config.rules.includeHidden, locale, showToast]);

  const handlePickFolder = useCallback(async () => {
    setFolderMenuOpen(false);
    try {
      const picked = await Sift.pickFolder({
        title: t.dialogPickTitle,
        message: t.dialogPickMessage,
        buttonLabel: t.dialogPickBtn,
      });
      if (picked) {
        await handleScan(picked);
      }
    } catch (err) {
      showToast(String(err));
    }
  }, [handleScan, showToast, t]);

  // Compute wheel pips & matched count from live report (switches to LargestFiles in Large view!)
  const wheelPips = useMemo(() => {
    if (!report) return [];
    if (cleanFilter === "large") {
      return report.largestFiles.map((f) => ({
        days: f.ageDaysModified,
        size: f.size,
        isReview: false,
      }));
    }
    return report.junkCandidates.map((c) => ({
      days: c.ageDaysModified,
      size: c.size,
      isReview: c.safety !== "safe",
    }));
  }, [report, cleanFilter]);

  const deferredCutoff = useDeferredValue(cutoffDays);

  // Reset category chip when leaving junk tabs
  useEffect(() => {
    if (cleanFilter === "large" || cleanFilter === "dup") {
      setCategoryChip(null);
    }
  }, [cleanFilter]);

  // Shared category size summary chips (rendered as horizontal pills on narrow, vertical breakdown in wide sidebar)
  const categoryChips = useMemo<CleanCategoryChip[]>(() => {
    if (!report || cleanFilter === "large" || cleanFilter === "dup") return [];
    const totals = new Map<string, CleanCategoryChip>();
    for (const c of report.junkCandidates) {
      if (c.ageDaysModified < deferredCutoff) continue;
      if (cleanFilter === "safe" && c.safety !== "safe") continue;
      const key = c.safety !== "safe" && cleanFilter === "all" ? "__review__" : c.category;
      const cur = totals.get(key) ?? { key, bytes: 0, count: 0, isReview: key === "__review__" };
      cur.bytes += c.size;
      cur.count++;
      totals.set(key, cur);
    }
    return Array.from(totals.values()).sort((a, b) => b.bytes - a.bytes);
  }, [report, deferredCutoff, cleanFilter]);

  // Clear stale category chip if no longer present
  useEffect(() => {
    if (categoryChip && !categoryChips.some((c) => c.key === categoryChip)) {
      setCategoryChip(null);
    }
  }, [categoryChip, categoryChips]);

  const { matchedCount, matchedBytes } = useMemo(() => {
    if (!report) return { matchedCount: 0, matchedBytes: 0 };
    let count = 0;
    let bytes = 0;
    const source = cleanFilter === "large" ? report.largestFiles : report.junkCandidates;
    for (const c of source) {
      if (c.ageDaysModified >= cutoffDays) {
        count++;
        bytes += c.size;
      }
    }
    return { matchedCount: count, matchedBytes: bytes };
  }, [report, cleanFilter, cutoffDays]);

  const { selectedBytes, selectedCandidates } = useMemo(() => {
    if (!report || selectedPaths.size === 0) {
      return {
        selectedBytes: 0,
        selectedCandidates: [] as Array<{ path: string; name: string; size: number; isDir: boolean }>,
      };
    }
    let sum = 0;
    const seen = new Set<string>();
    const list: Array<{ path: string; name: string; size: number; isDir: boolean }> = [];
    for (const c of report.junkCandidates) {
      if (selectedPaths.has(c.path) && !seen.has(c.path)) {
        seen.add(c.path);
        sum += c.size;
        list.push({ path: c.path, name: c.name, size: c.size, isDir: c.isDir });
      }
    }
    for (const f of report.largestFiles) {
      if (selectedPaths.has(f.path) && !seen.has(f.path)) {
        seen.add(f.path);
        sum += f.size;
        list.push({ path: f.path, name: f.name, size: f.size, isDir: f.isDir });
      }
    }
    for (const grp of report.duplicateGroups ?? []) {
      for (const df of grp.files) {
        if (selectedPaths.has(df.path) && !seen.has(df.path)) {
          seen.add(df.path);
          sum += df.size;
          list.push({ path: df.path, name: df.name, size: df.size, isDir: false });
        }
      }
    }
    return { selectedBytes: sum, selectedCandidates: list };
  }, [report, selectedPaths]);

  const handleTogglePath = useCallback((path: string) => {
    setDrawerOpen(false);
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const handleToggleRange = useCallback((paths: string[], select: boolean) => {
    setDrawerOpen(false);
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      for (const p of paths) {
        if (select) next.add(p);
        else next.delete(p);
      }
      return next;
    });
  }, []);

  const handleSwitchDuplicateKeep = useCallback((oldKeepPath: string, newKeepPath: string) => {
    setDrawerOpen(false);
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      const wasSelected = next.has(newKeepPath);
      next.delete(newKeepPath);
      if (wasSelected && oldKeepPath) {
        next.add(oldKeepPath);
      }
      return next;
    });
  }, []);

  const handleRemoveFromSelection = useCallback((path: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      next.delete(path);
      if (next.size === 0) {
        setDrawerOpen(false);
      }
      return next;
    });
    setCleanupPreview((prev) => {
      if (!prev) return prev;
      const items = prev.items.filter((it) => it.path !== path);
      let totalSize = 0;
      let allowedCount = 0;
      let blockedCount = 0;
      for (const it of items) {
        if (it.blocked) blockedCount++;
        else {
          allowedCount++;
          totalSize += it.size;
        }
      }
      return {
        ...prev,
        totalCount: items.length,
        allowedCount,
        blockedCount,
        totalSize,
        items,
      };
    });
  }, []);

  const handleSelectMany = useCallback(
    (paths: string[]) => {
      setDrawerOpen(false);
      setSelectedPaths(new Set(paths));
      showToast(t.tSelectAll(paths.length));
    },
    [showToast, t],
  );

  const handleClearSelection = useCallback(() => {
    setDrawerOpen(false);
    setSelectedPaths(new Set());
  }, []);

  const handleToggleDrawer = useCallback(async () => {
    if (drawerOpen) {
      setDrawerOpen(false);
      return;
    }
    const list = Array.from(selectedPaths);
    if (list.length === 0) return;

    // Seed exact items synchronously on Frame 0 so the slide-up animation NEVER jumps height mid-flight
    setCleanupPreview({
      totalCount: selectedCandidates.length,
      allowedCount: selectedCandidates.length,
      blockedCount: 0,
      totalSize: selectedBytes,
      items: selectedCandidates.map((c) => ({
        path: c.path,
        name: c.name,
        size: c.size,
        isDir: c.isDir,
        blocked: false,
        blockNote: "",
      })),
    });
    setDrawerOpen(true);

    const reqId = ++previewReqIdRef.current;
    const knownSizes = new Map<string, number>();
    for (const c of selectedCandidates) knownSizes.set(c.path, c.size);

    try {
      const prev = await Sift.previewCleanup(list);
      if (previewReqIdRef.current !== reqId) return;
      let mergedTotal = 0;
      const mergedItems = prev.items.map((it) => {
        const size = it.size > 0 ? it.size : (knownSizes.get(it.path) ?? 0);
        if (!it.blocked) mergedTotal += size;
        return { ...it, size };
      });
      setCleanupPreview({
        ...prev,
        totalSize: mergedTotal,
        items: mergedItems,
      });
    } catch (err) {
      if (previewReqIdRef.current !== reqId) return;
      showToast(String(err));
      setDrawerOpen(false);
    }
  }, [drawerOpen, selectedPaths, selectedCandidates, selectedBytes, showToast]);

  const removePathsLocally = useCallback((removed: Set<string>) => {
    setReport((prev) => {
      if (!prev) return prev;
      let removedJunkTotal = 0;
      let removedLargeOnly = 0;
      let removedSafeCount = 0;
      let removedSafeSize = 0;
      let removedReviewCount = 0;
      let removedReviewSize = 0;
      const junkPathSet = new Set<string>();
      const nextCandidates = prev.junkCandidates.filter((c) => {
        junkPathSet.add(c.path);
        if (!removed.has(c.path)) return true;
        removedJunkTotal += c.size;
        if (c.safety === "safe") {
          removedSafeCount++;
          removedSafeSize += c.size;
        } else {
          removedReviewCount++;
          removedReviewSize += c.size;
        }
        return false;
      });
      const nextLargest = prev.largestFiles.filter((f) => {
        if (!removed.has(f.path)) return true;
        if (!junkPathSet.has(f.path)) {
          removedLargeOnly += f.size;
        }
        return false;
      });
      const nextDuplicateGroups = (prev.duplicateGroups ?? [])
        .map((grp) => {
          const remaining = grp.files.filter((f) => !removed.has(f.path));
          return {
            ...grp,
            files: remaining,
            fileCount: remaining.length,
            reclaimable: remaining.length >= 2 ? grp.size * (remaining.length - 1) : 0,
          };
        })
        .filter((grp) => grp.files.length >= 2);
      return {
        ...prev,
        junkCandidates: nextCandidates,
        largestFiles: nextLargest,
        duplicateGroups: nextDuplicateGroups,
        summary: {
          ...prev.summary,
          totalSize: Math.max(0, prev.summary.totalSize - removedJunkTotal - removedLargeOnly),
          junkCount: nextCandidates.length,
          junkTotalSize: Math.max(0, prev.summary.junkTotalSize - removedJunkTotal),
          safeJunkCount: Math.max(0, prev.summary.safeJunkCount - removedSafeCount),
          safeJunkSize: Math.max(0, prev.summary.safeJunkSize - removedSafeSize),
          reviewJunkCount: Math.max(0, prev.summary.reviewJunkCount - removedReviewCount),
          reviewJunkSize: Math.max(0, prev.summary.reviewJunkSize - removedReviewSize),
        },
      };
    });
  }, []);

  const handleConfirmTrash = useCallback(async () => {
    const list = Array.from(selectedPaths);
    if (list.length === 0) return;
    setDrawerOpen(false);
    setTaskProgress({ kind: "trash", done: 0, total: list.length, current: "" });
    try {
      const res = await Sift.moveToTrash(list);
      const trashedSet = new Set(
        res.results.filter((r) => r.success).map((r) => r.path),
      );
      if (trashedSet.size > 0) {
        removePathsLocally(trashedSet);
      }
      setSelectedPaths((prev) => {
        const next = new Set(prev);
        trashedSet.forEach((p) => next.delete(p));
        return next;
      });
      const failedItems = res.results.filter((r) => !r.success);
      setTrashFailures(failedItems);
      setCleanupPreview(null);
      if (failedItems.length > 0) {
        showToast(
          t.tTrashedPartial(res.trashedCount, failedItems.length, formatBytes(res.reclaimedBytes)),
        );
      } else {
        showToast(t.tTrashed(res.trashedCount, formatBytes(res.reclaimedBytes)));
      }
    } catch (err) {
      const msg = String(err);
      if (msg.includes("canceled")) {
        showToast(t.tCanceled);
        if (selectedPath) await handleScan(selectedPath);
      } else {
        showToast(msg);
      }
    } finally {
      setTaskProgress(null);
    }
  }, [selectedPaths, selectedPath, handleScan, removePathsLocally, showToast, t]);

  const handleApplyOrganize = useCallback(async () => {
    if (!orgPlan) return;
    const total = Math.max(0, orgPlan.totalFiles - excludedOrgPaths.size);
    if (total === 0) return;
    setTaskProgress({ kind: "organize", done: 0, total, current: "" });
    try {
      const res = await Sift.applyOrganizePlan({
        planId: orgPlan.planId,
        excludedPaths: Array.from(excludedOrgPaths),
      });
      const undo = await Sift.getUndoStatus();
      setUndoStatus(undo);
      showToast(t.tOrgDone(res.movedCount));
      if (selectedPath) {
        await handleScan(selectedPath);
      }
    } catch (err) {
      const msg = String(err);
      if (msg.includes("canceled")) {
        showToast(t.tCanceled);
        const undo = await Sift.getUndoStatus();
        setUndoStatus(undo);
        if (selectedPath) await handleScan(selectedPath);
      } else {
        showToast(msg);
      }
    } finally {
      setTaskProgress(null);
    }
  }, [orgPlan, excludedOrgPaths, selectedPath, handleScan, showToast, t]);

  const handleUndoLast = useCallback(async () => {
    try {
      const res = await Sift.undoLastOrganize();
      const undo = await Sift.getUndoStatus();
      setUndoStatus(undo);
      showToast(t.tUndoDone(res.movedCount));
      if (selectedPath) {
        await handleScan(selectedPath);
      }
    } catch (err) {
      showToast(String(err));
    }
  }, [selectedPath, handleScan, showToast, t]);

  const handleCancelScan = useCallback(() => {
    void Sift.cancelScan();
  }, []);

  const handleCancelTask = useCallback(() => {
    void Sift.cancelTask();
  }, []);

  const handleToggleGroupExclude = useCallback((sourcePaths: string[], exclude: boolean) => {
    setExcludedOrgPaths((prev) => {
      const next = new Set(prev);
      for (const p of sourcePaths) {
        if (exclude) next.add(p);
        else next.delete(p);
      }
      return next;
    });
  }, []);

  const handleProtect = useCallback(
    async (path: string, name: string) => {
      try {
        const updated = await Sift.addWhitelist(path);
        setConfig(updated);
        removePathsLocally(new Set([path]));
        setSelectedPaths((prev) => {
          const next = new Set(prev);
          next.delete(path);
          return next;
        });
        showToast(t.tProtected(name));
      } catch (err) {
        showToast(String(err));
      }
    },
    [removePathsLocally, showToast, t],
  );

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
    if (rulesDirtyRef.current && selectedPath) {
      rulesDirtyRef.current = false;
      void handleScan(selectedPath);
    } else {
      rulesDirtyRef.current = false;
      showToast(t.tSaved);
    }
  }, [selectedPath, handleScan, showToast, t]);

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

  const handleResetCutoff = useCallback(() => {
    setCutoffDays(0);
  }, []);

  const handleSwitchOrganize = useCallback(() => {
    setMode("organize");
    setDrawerOpen(false);
  }, []);

  const customRecentFolders = useMemo(() => {
    const quickSet = new Set(quickFolders.map((qf) => qf.path));
    return (config.recentFolders ?? []).filter((p) => p && !quickSet.has(p));
  }, [config.recentFolders, quickFolders]);

  const activeOrganizeCount = orgPlan
    ? Math.max(0, orgPlan.totalFiles - excludedOrgPaths.size)
    : 0;
  const isOnboarding = !selectedPath && !report && !scanning;

  return (
    <div className="relative w-full h-full overflow-hidden">
      {/* Centered Bottom Toast (above footer, never obscures hero readout or clips) */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="pointer-events-none fixed inset-x-3 bottom-[66px] z-50 flex justify-center transition-all duration-200"
        style={{
          opacity: toast ? 1 : 0,
          transform: toast ? "translateY(0)" : "translateY(6px)",
        }}
      >
        {toast && (
          <div
            className="max-w-full min-[600px]:max-w-[440px] truncate px-3 py-1.5 rounded-[8px] text-[11.5px] font-medium"
            style={{
              background: "var(--toast-bg)",
              color: "var(--toast-fg)",
              border: "1px solid var(--toast-border)",
              boxShadow: "var(--toast-shadow)",
            }}
          >
            {toast}
          </div>
        )}
      </div>

      {/* Main / Onboarding Layer */}
      <div
        className={`d-screen d-screen-main ${settingsOpen ? "pushed" : ""}`}
        aria-hidden={settingsOpen}
        inert={settingsOpen}
      >
        {isOnboarding ? (
          <OnboardingView
            quickFolders={quickFolders}
            recentFolders={customRecentFolders}
            onPickFolder={() => void handlePickFolder()}
            onSelectFolder={(p) => void handleScan(p)}
            onScanSystemCaches={() => void handleScan(SYSTEM_CACHES_PATH)}
            onOpenSettings={() => setSettingsOpen(true)}
            t={t}
          />
        ) : (
          <>
            {/* 48px Integrated Native Titlebar (traffic lights sit inside 0..76px) */}
            <header className="d-topbar relative z-15">
              <button
                type="button"
                className="d-btn d-btn-secondary max-w-[196px]"
                aria-haspopup="menu"
                aria-expanded={folderMenuOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setFolderMenuOpen((v) => !v);
                }}
                title={isSystemCaches ? quickCleanLabel : selectedPath}
              >
                {isSystemCaches ? (
                  <HardDrive size={13} strokeWidth={1.85} style={{ color: "var(--emerald)" }} />
                ) : (
                  <Folder size={13} strokeWidth={1.75} />
                )}
                <span className="truncate">
                  {isSystemCaches
                    ? quickCleanLabel
                    : (() => {
                        const matched = quickFolders.find((qf) => qf.path === selectedPath);
                        return matched
                          ? t.quickFolders[matched.id] ?? matched.label
                          : folderBaseName(selectedPath);
                      })()}
                </span>
                <ChevronDown size={12} strokeWidth={1.75} style={{ opacity: 0.5 }} />
              </button>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="d-btn d-btn-ghost icon-only"
                  title={t.rescan}
                  aria-label={t.rescan}
                  disabled={scanning || !!taskProgress}
                  onClick={() => selectedPath && void handleScan(selectedPath)}
                >
                  <RefreshCw
                    size={14}
                    strokeWidth={1.75}
                    className={scanning ? "animate-spin" : ""}
                  />
                </button>
                <button
                  type="button"
                  className="d-btn d-btn-ghost icon-only"
                  title={t.settingsTitle}
                  aria-label={t.settingsTitle}
                  onClick={() => setSettingsOpen(true)}
                >
                  <Settings size={14} strokeWidth={1.75} />
                </button>
                <WindowControls t={t} />
              </div>

              {/* Native-style Folder Popover */}
              <div
                data-no-drag
                role="menu"
                aria-hidden={!folderMenuOpen}
                inert={!folderMenuOpen}
                onClick={(e) => e.stopPropagation()}
                className="d-popover absolute top-[46px] left-[var(--topbar-pad-left)] w-[228px] rounded-[10px] p-1 z-40 origin-top-left transition-all duration-150"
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
                {quickFolders
                  .filter((qf) => qf.exists)
                  .map((qf) => (
                    <button
                      key={qf.id}
                      type="button"
                      role="menuitem"
                      onClick={() => void handleScan(qf.path)}
                      className="w-full h-[30px] px-2 rounded-[6px] border-none bg-transparent hover:bg-[var(--surface-muted)] text-[12px] font-medium flex items-center gap-2 cursor-pointer text-left"
                      style={{ color: "var(--ink-1)" }}
                    >
                      <Folder size={13} strokeWidth={1.75} style={{ color: "var(--ink-2)" }} />
                      <span className="truncate">{t.quickFolders[qf.id] ?? qf.label}</span>
                    </button>
                  ))}
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleScan(SYSTEM_CACHES_PATH)}
                  className="w-full h-[30px] px-2 rounded-[6px] border-none bg-transparent hover:bg-[var(--surface-muted)] text-[12px] font-medium flex items-center gap-2 cursor-pointer text-left"
                  style={{ color: "var(--ink-1)" }}
                >
                  <HardDrive size={13} strokeWidth={1.85} style={{ color: "var(--emerald)" }} />
                  <span className="truncate">{quickCleanLabel}</span>
                </button>
                {customRecentFolders.length > 0 && (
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
                    {customRecentFolders.map((rp) => (
                      <button
                        key={rp}
                        type="button"
                        role="menuitem"
                        title={rp}
                        onClick={() => void handleScan(rp)}
                        className="w-full h-[28px] px-2 rounded-[6px] border-none bg-transparent hover:bg-[var(--surface-muted)] text-[11.5px] font-medium flex items-center gap-2 cursor-pointer text-left"
                        style={{ color: "var(--ink-1)" }}
                      >
                        <Clock size={12} strokeWidth={1.8} style={{ color: "var(--ink-3)" }} className="shrink-0" />
                        <span className="truncate">{folderBaseName(rp)}</span>
                      </button>
                    ))}
                  </>
                )}
                <div
                  className="h-px my-1 mx-0.5"
                  style={{ background: "var(--line-subtle)" }}
                />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handlePickFolder()}
                  className="w-full h-[30px] px-2 rounded-[6px] border-none bg-transparent hover:bg-[var(--surface-muted)] text-[12px] font-semibold flex items-center gap-2 cursor-pointer text-left"
                  style={{ color: "var(--ink-1)" }}
                >
                  <Plus size={13} strokeWidth={2} />
                  <span>{t.pickFolder}</span>
                </button>
              </div>
            </header>

            {/* 2px Live Scan Progress Hairline */}
            <div className="h-[2px] w-full overflow-hidden shrink-0">
              {scanning && (
                <div
                  className="h-full w-2/3 animate-pulse"
                  style={{ background: "var(--accent)" }}
                />
              )}
            </div>

            {/* Responsive Workspace: Stacked (< 780px) -> Two-Column Split (>= 780px) */}
            <div className="d-workspace">
              {/* Left Control Sidebar / Top Summary Header */}
              <section className="d-sidebar px-3 pt-3 pb-2.5 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2.5 px-0.5">
                  <div className="min-w-0">
                    <div className="text-[26px] font-bold tracking-[-0.035em] leading-[1.05] tabular">
                      {scanning
                        ? formatBytes(scanProgress?.totalBytes ?? 0)
                        : mode === "clean"
                          ? formatBytes(
                              selectedPaths.size > 0
                                ? selectedBytes
                                : cleanFilter === "large"
                                  ? matchedBytes
                                  : report?.summary.safeJunkSize ?? 0,
                            )
                          : t.filesCount(activeOrganizeCount)}
                    </div>
                    <div
                      className="text-[11.5px] mt-1 truncate tabular"
                      style={{ color: "var(--ink-2)" }}
                    >
                      {scanning
                        ? scanProgress?.stage === "hashing"
                          ? t.hashingStatus
                          : t.scanningStatus(
                              scanProgress?.scannedFiles ?? 0,
                              formatBytes(scanProgress?.totalBytes ?? 0),
                            )
                        : mode === "clean"
                          ? t.selectedSub(
                              selectedPaths.size,
                              formatBytes(report?.summary.totalSize ?? 0),
                            )
                          : t.orgSub(orgPlan?.groups.length ?? 0)}
                    </div>
                  </div>

                  {!isSystemCaches && (
                    <div className="d-seg-track shrink-0" role="tablist">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mode === "clean"}
                        className={`d-seg-btn ${mode === "clean" ? "active" : ""}`}
                        onClick={() => {
                          setMode("clean");
                          setDrawerOpen(false);
                        }}
                      >
                        {t.clean}
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={mode === "organize"}
                        className={`d-seg-btn ${mode === "organize" ? "active" : ""}`}
                        onClick={() => {
                          setMode("organize");
                          setDrawerOpen(false);
                        }}
                      >
                        {t.organize}
                      </button>
                    </div>
                  )}
                </div>

                {mode === "clean" ? (
                  <>
                    <TimeWheel
                      cutoffDays={cutoffDays}
                      onChangeDays={setCutoffDays}
                      pips={wheelPips}
                      matchedCount={matchedCount}
                      matchedBytes={matchedBytes}
                      isDark={isDark}
                      locale={locale}
                      t={t}
                    />

                    {/* Wide-Mode Sidebar Category Breakdown (replaces cramped horizontal pills) */}
                    {categoryChips.length > 0 && (
                      <div className="d-wide-only d-panel flex-col gap-1" style={{ padding: "8px" }}>
                        {categoryChip && (
                          <div className="flex items-center justify-end px-1 pb-0.5">
                            <button
                              type="button"
                              onClick={() => setCategoryChip(null)}
                              className="text-[10.5px] font-medium border-none bg-transparent cursor-pointer px-1 py-0.5 rounded-[4px] hover:bg-[var(--surface-muted)] transition-colors"
                              style={{ color: "var(--ink-2)" }}
                            >
                              {t.clearSel}
                            </button>
                          </div>
                        )}
                        {(() => {
                          const maxBytes = Math.max(1, categoryChips[0]?.bytes ?? 1);
                          return categoryChips.map((chip) => {
                            const active = categoryChip === chip.key;
                            const label = chip.isReview
                              ? t.review
                              : t.categories[chip.key] ?? chip.key;
                            const pct = Math.max(4, Math.min(100, (chip.bytes / maxBytes) * 100));
                            return (
                              <button
                                key={chip.key}
                                type="button"
                                aria-pressed={active}
                                onClick={() =>
                                  setCategoryChip((prev) => (prev === chip.key ? null : chip.key))
                                }
                                className={`w-full text-left px-2 py-1.5 rounded-[7px] cursor-pointer transition-colors flex flex-col gap-1 border border-transparent ${
                                  active ? "" : "bg-transparent hover:bg-[var(--surface-hover)]"
                                }`}
                                style={
                                  active
                                    ? {
                                        background: chip.isReview
                                          ? "var(--amber-soft)"
                                          : "var(--emerald-soft)",
                                      }
                                    : undefined
                                }
                              >
                                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                                  <span
                                    className="truncate font-medium"
                                    style={{
                                      color: active
                                        ? chip.isReview
                                          ? "var(--amber)"
                                          : "var(--emerald)"
                                        : "var(--ink-1)",
                                      fontWeight: active ? 600 : 500,
                                    }}
                                  >
                                    {label}
                                  </span>
                                  <span
                                    className="text-[10.5px] tabular shrink-0"
                                    style={{
                                      color: active
                                        ? chip.isReview
                                          ? "var(--amber)"
                                          : "var(--emerald)"
                                        : "var(--ink-3)",
                                    }}
                                  >
                                    {t.wheelSummary(chip.count, formatBytes(chip.bytes))}
                                  </span>
                                </div>
                                <div
                                  className="h-[3px] w-full rounded-full overflow-hidden"
                                  style={{ background: "var(--surface-muted)" }}
                                >
                                  <div
                                    className="h-full rounded-full transition-[width] duration-200"
                                    style={{
                                      width: `${pct}%`,
                                      background: chip.isReview ? "var(--amber)" : "var(--emerald)",
                                      opacity: active ? 0.95 : 0.65,
                                    }}
                                  />
                                </div>
                              </button>
                            );
                          });
                        })()}
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    <div className="d-panel">
                      <div
                        className="flex items-center justify-between mb-1.5 text-[11px]"
                        style={{ color: "var(--ink-2)" }}
                      >
                        <span>{t.orgStrategyTitle}</span>
                        <span
                          className="font-semibold tabular"
                          style={{ color: "var(--ink-1)" }}
                        >
                          {t.orgStat(activeOrganizeCount, orgPlan?.groups.length ?? 0)}
                        </span>
                      </div>
                      <div className="d-seg-track three" role="group" aria-label={t.orgStrategyTitle}>
                        {(
                          [
                            ["by_type", t.byType],
                            ["by_date", t.byDate],
                            ["hybrid", t.hybrid],
                          ] as Array<[OrganizeStrategy, string]>
                        ).map(([st, lbl]) => (
                          <button
                            key={st}
                            type="button"
                            aria-pressed={orgStrategy === st}
                            className={`d-seg-btn ${orgStrategy === st ? "active" : ""}`}
                            onClick={() => setOrgStrategy(st)}
                          >
                            {lbl}
                          </button>
                        ))}
                      </div>
                      <div
                        className="flex items-center justify-between gap-2 mt-2 pt-2 text-[11.5px]"
                        style={{ borderTop: "1px solid var(--line-subtle)" }}
                      >
                        <span style={{ color: "var(--ink-2)" }}>{t.orgIncludeDirs}</span>
                        <button
                          type="button"
                          role="switch"
                          aria-label={t.orgIncludeDirs}
                          aria-checked={organizeDirs}
                          onClick={() => setOrganizeDirs((v) => !v)}
                          className={`d-switch ${organizeDirs ? "on" : ""}`}
                        />
                      </div>
                    </div>

                    {/* Wide-Mode Organize Target Folder Distribution */}
                    {orgPlan && orgPlan.groups.length > 0 && (
                      <div className="d-wide-only d-panel flex-col gap-2" style={{ padding: "10px 11px" }}>
                        {(() => {
                          const maxSize = Math.max(
                            1,
                            ...orgPlan.groups.map((g) => g.totalSize),
                          );
                          return orgPlan.groups.map((grp) => {
                            const pct = Math.max(
                              4,
                              Math.min(100, (grp.totalSize / maxSize) * 100),
                            );
                            return (
                              <div key={grp.folderName} className="flex flex-col gap-1">
                                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                                  <span
                                    className="truncate font-medium"
                                    style={{ color: "var(--ink-1)" }}
                                  >
                                    {grp.folderName}
                                  </span>
                                  <span
                                    className="text-[10.5px] tabular shrink-0"
                                    style={{ color: "var(--ink-3)" }}
                                  >
                                    {t.wheelSummary(grp.fileCount, formatBytes(grp.totalSize))}
                                  </span>
                                </div>
                                <div
                                  className="h-[3px] w-full rounded-full overflow-hidden"
                                  style={{ background: "var(--surface-muted)" }}
                                >
                                  <div
                                    className="h-full rounded-full"
                                    style={{
                                      width: `${pct}%`,
                                      background: "var(--emerald)",
                                      opacity: 0.65,
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    )}
                  </>
                )}
              </section>

              {/* Active Workspace List */}
              {mode === "clean" ? (
                <CleanList
                  candidates={report?.junkCandidates ?? []}
                  largestFiles={report?.largestFiles ?? []}
                  duplicateGroups={report?.duplicateGroups ?? []}
                  totalFolderSize={report?.summary.totalSize ?? 0}
                  isSystemCaches={isSystemCaches}
                  filter={cleanFilter}
                  onChangeFilter={setCleanFilter}
                  categoryChips={categoryChips}
                  categoryChip={categoryChip}
                  onChangeCategoryChip={setCategoryChip}
                  cutoffDays={cutoffDays}
                  selectedPaths={selectedPaths}
                  onTogglePath={handleTogglePath}
                  onToggleRange={handleToggleRange}
                  onSwitchDuplicateKeep={handleSwitchDuplicateKeep}
                  onSelectMany={handleSelectMany}
                  onClearSelection={handleClearSelection}
                  onQuickLook={handleQuickLook}
                  onRevealInFinder={handleRevealInFinder}
                  onProtect={handleProtect}
                  onResetCutoff={handleResetCutoff}
                  onSwitchOrganize={handleSwitchOrganize}
                  locale={locale}
                  t={t}
                />
              ) : (
                <OrganizeList
                  plan={orgPlan}
                  loading={loadingOrgPlan}
                  excludedPaths={excludedOrgPaths}
                  onToggleExclude={(src) =>
                    setExcludedOrgPaths((prev) => {
                      const next = new Set(prev);
                      if (next.has(src)) next.delete(src);
                      else next.add(src);
                      return next;
                    })
                  }
                  onToggleGroupExclude={handleToggleGroupExclude}
                  onQuickLook={handleQuickLook}
                  onRevealInFinder={handleRevealInFinder}
                  undoStatus={undoStatus}
                  onUndoLast={() => void handleUndoLast()}
                  busy={!!taskProgress || scanning}
                  t={t}
                />
              )}
            </div>

            {/* Footer Dock with Two-Tap Confirm + Live Cancellable Progress */}
            <FooterDock
              mode={mode}
              selectedCount={selectedPaths.size}
              selectedBytes={selectedBytes}
              totalFolderSize={report?.summary.totalSize ?? 0}
              drawerOpen={drawerOpen}
              preview={cleanupPreview}
              onToggleDrawer={() => void handleToggleDrawer()}
              onRemoveFromSelection={handleRemoveFromSelection}
              onConfirmTrash={() => void handleConfirmTrash()}
              activeOrganizeCount={activeOrganizeCount}
              onApplyOrganize={() => void handleApplyOrganize()}
              scanning={scanning}
              scanProgress={scanProgress}
              onCancelScan={handleCancelScan}
              taskProgress={taskProgress}
              onCancelTask={handleCancelTask}
              trashFailures={trashFailures}
              onDismissFailures={() => setTrashFailures([])}
              t={t}
            />
          </>
        )}
      </div>

      {/* Push-Slide Native Settings Screen */}
      <SettingsView
        open={settingsOpen}
        config={config}
        onClose={handleCloseSettings}
        onUpdateConfig={(next, rescan) => void handleUpdateConfig(next, rescan)}
        onResetRules={() => void handleResetRules()}
        onPickWhitelist={() => void handlePickWhitelist()}
        onRemoveWhitelist={(p) => void handleRemoveWhitelist(p)}
        t={t}
      />
    </div>
  );
};

export default App;
