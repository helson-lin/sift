import { useCallback, useEffect, useState } from "react";
import { Sift, type OrganizePlan, type TaskProgress, type UndoStatus } from "../mygo";
import type { Locale, Messages } from "../i18n";
import type { AppMode, OrganizeStrategy } from "../types/clean";

interface UseOrganizeWorkflowOptions {
  mode: AppMode;
  selectedPath: string;
  isSystemCaches: boolean;
  includeHidden: boolean;
  locale: Locale;
  t: Messages;
  showToast: (msg: string) => void;
  setTaskProgress: React.Dispatch<React.SetStateAction<TaskProgress | null>>;
  handleScan: (targetPath: string) => Promise<void>;
}

export function useOrganizeWorkflow({
  mode,
  selectedPath,
  isSystemCaches,
  includeHidden,
  locale,
  t,
  showToast,
  setTaskProgress,
  handleScan,
}: UseOrganizeWorkflowOptions) {
  const [orgStrategy, setOrgStrategy] = useState<OrganizeStrategy>("by_type");
  const [organizeDirs, setOrganizeDirs] = useState(false);
  const [orgPlan, setOrgPlan] = useState<OrganizePlan | null>(null);
  const [loadingOrgPlan, setLoadingOrgPlan] = useState(false);
  const [excludedOrgPaths, setExcludedOrgPaths] = useState<Set<string>>(new Set());
  const [undoStatus, setUndoStatus] = useState<UndoStatus | null>(null);

  const resetOrganizeState = useCallback(() => {
    setOrgPlan(null);
    setExcludedOrgPaths(new Set());
  }, []);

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
          includeHidden,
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
  }, [mode, selectedPath, isSystemCaches, orgStrategy, organizeDirs, includeHidden, locale, showToast]);

  const handleToggleExclude = useCallback((src: string) => {
    setExcludedOrgPaths((prev) => {
      const next = new Set(prev);
      if (next.has(src)) next.delete(src);
      else next.add(src);
      return next;
    });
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

  const handleToggleOrganizeDirs = useCallback(() => {
    setOrganizeDirs((v) => !v);
  }, []);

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
  }, [orgPlan, excludedOrgPaths, selectedPath, handleScan, setTaskProgress, showToast, t]);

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

  const activeOrganizeCount = orgPlan
    ? Math.max(0, orgPlan.totalFiles - excludedOrgPaths.size)
    : 0;

  return {
    orgStrategy,
    setOrgStrategy,
    organizeDirs,
    handleToggleOrganizeDirs,
    orgPlan,
    loadingOrgPlan,
    excludedOrgPaths,
    undoStatus,
    setUndoStatus,
    activeOrganizeCount,
    resetOrganizeState,
    handleToggleExclude,
    handleToggleGroupExclude,
    handleApplyOrganize,
    handleUndoLast,
  };
}
