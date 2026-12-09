import { useCallback, useMemo, useRef, useState } from "react";
import {
  Sift,
  type AppConfig,
  type CleanupPreview,
  type ScanReport,
  type TaskProgress,
  type TrashItemResult,
} from "../mygo";
import type { Messages } from "../i18n";
import { formatBytes } from "../utils/format";

interface UseCleanupWorkflowOptions {
  report: ScanReport | null;
  setReport: React.Dispatch<React.SetStateAction<ScanReport | null>>;
  selectedPath: string;
  t: Messages;
  showToast: (msg: string) => void;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
  setTaskProgress: React.Dispatch<React.SetStateAction<TaskProgress | null>>;
  handleScan: (targetPath: string) => Promise<void>;
  onTrashComplete?: () => void;
}

export function useCleanupWorkflow({
  report,
  setReport,
  selectedPath,
  t,
  showToast,
  setConfig,
  setTaskProgress,
  handleScan,
  onTrashComplete,
}: UseCleanupWorkflowOptions) {
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cleanupPreview, setCleanupPreview] = useState<CleanupPreview | null>(null);
  const [trashFailures, setTrashFailures] = useState<TrashItemResult[]>([]);
  const previewReqIdRef = useRef<number>(0);

  const resetCleanupState = useCallback(() => {
    setDrawerOpen(false);
    setCleanupPreview(null);
    setTrashFailures([]);
    setSelectedPaths(new Set());
  }, []);

  const dismissFailures = useCallback(() => {
    setTrashFailures([]);
  }, []);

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

  const removePathsLocally = useCallback(
    (removed: Set<string>) => {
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
    },
    [setReport],
  );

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
        onTrashComplete?.();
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
  }, [selectedPaths, selectedPath, handleScan, onTrashComplete, removePathsLocally, setTaskProgress, showToast, t]);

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
    [removePathsLocally, setConfig, showToast, t],
  );

  return {
    selectedPaths,
    drawerOpen,
    setDrawerOpen,
    cleanupPreview,
    trashFailures,
    dismissFailures,
    selectedBytes,
    resetCleanupState,
    handleTogglePath,
    handleToggleRange,
    handleSwitchDuplicateKeep,
    handleRemoveFromSelection,
    handleSelectMany,
    handleClearSelection,
    handleToggleDrawer,
    handleConfirmTrash,
    handleProtect,
  };
}
