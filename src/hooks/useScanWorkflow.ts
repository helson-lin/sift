import { startTransition, useCallback, useEffect, useRef, useState } from "react";
import {
  Sift,
  events,
  type AppConfig,
  type ScanProgress,
  type ScanReport,
} from "../mygo";
import type { Messages } from "../i18n";
import { SMART_CHECKUP_PATH, SYSTEM_CACHES_PATH, type AppMode, type CleanFilter } from "../types/clean";
import { formatBytes } from "../utils/format";

function normalizeScanTarget(p: string, win: boolean): string {
  if (!p || p === SYSTEM_CACHES_PATH || p === SMART_CHECKUP_PATH) return p;
  let norm = win ? p.replace(/\//g, "\\") : p;
  if (win && /^[A-Za-z]:[\\/]*$/.test(norm)) {
    return `${norm.slice(0, 2).toLowerCase()}\\`;
  }
  if (!win && /^\/+$/.test(norm)) {
    return "/";
  }
  norm = norm.replace(/[/\\]+$/, "");
  return win ? norm.toLowerCase() : norm;
}

function sameScanTarget(a: string, b: string, win: boolean): boolean {
  return normalizeScanTarget(a, win) === normalizeScanTarget(b, win);
}

interface UseScanWorkflowOptions {
  isWindows: boolean;
  isRecentEligible?: (path: string) => boolean;
  t: Messages;
  showToast: (msg: string) => void;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
  setMode: React.Dispatch<React.SetStateAction<AppMode>>;
  onScanStart: () => void;
}

export function useScanWorkflow({
  isWindows,
  isRecentEligible,
  t,
  showToast,
  setConfig,
  setMode,
  onScanStart,
}: UseScanWorkflowOptions) {
  const [selectedPath, setSelectedPath] = useState<string>("");
  const [report, setReport] = useState<ScanReport | null>(null);
  const [cleanFilter, setCleanFilter] = useState<CleanFilter>("all");
  const [categoryChip, setCategoryChip] = useState<string | null>(null);
  const [cutoffDays, setCutoffDays] = useState<number>(30);
  const [scanning, setScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<ScanProgress | null>(null);

  const scanningRef = useRef<boolean>(false);
  const activeScanTargetRef = useRef<string>("");
  const scanSeqRef = useRef<number>(0);
  const userAdjustedDuringScanRef = useRef<boolean>(false);

  const handleScan = useCallback(
    async (targetPath: string) => {
      if (!targetPath) return;
      const seq = ++scanSeqRef.current;
      scanningRef.current = true;
      activeScanTargetRef.current = targetPath;
      userAdjustedDuringScanRef.current = false;

      setSelectedPath(targetPath);
      setReport(null);
      setCleanFilter("all");
      setCutoffDays(0);
      setCategoryChip(null);
      onScanStart();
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
        const isCheckup = targetPath === SMART_CHECKUP_PATH;
        if (isCaches || isCheckup || (isRecentEligible && !isRecentEligible(targetPath))) {
          setMode("clean");
        }
        const res = isCheckup
          ? await Sift.scanSmartCheckup()
          : isCaches
            ? await Sift.scanSystemCaches()
            : await Sift.scanFolder({ path: targetPath });
        if (scanSeqRef.current !== seq) {
          return;
        }
        scanningRef.current = false;
        setReport(res);
        if (!isCaches && !isCheckup && (!isRecentEligible || isRecentEligible(targetPath))) {
          setConfig((prev) => {
            const nextRecent = [
              targetPath,
              ...(prev.recentFolders ?? []).filter((p) => p !== targetPath),
            ].slice(0, 5);
            return { ...prev, recentFolders: nextRecent };
          });
        }

        if (!userAdjustedDuringScanRef.current) {
          if (isCaches || isCheckup) {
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
        }

        showToast(
          t.tScanDone(res.summary.totalFiles, formatBytes(res.summary.safeJunkSize)),
        );
      } catch (err) {
        if (scanSeqRef.current !== seq) {
          return;
        }
        const msg = String(err);
        if (msg.includes("canceled")) {
          showToast(t.tCanceled);
        } else {
          showToast(msg);
        }
      } finally {
        if (scanSeqRef.current === seq) {
          scanningRef.current = false;
          setScanning(false);
          setScanProgress(null);
        }
      }
    },
    [isRecentEligible, onScanStart, setConfig, setMode, showToast, t],
  );

  // Stable ref for event listeners so we never re-subscribe on language/state changes
  const handleScanRef = useRef(handleScan);
  useEffect(() => {
    handleScanRef.current = handleScan;
  }, [handleScan]);

  useEffect(() => {
    const offScan = events.scanProgress.on((p) => setScanProgress(p));
    const offPartial = events.scanPartial.on((partial) => {
      if (!scanningRef.current) return;
      if (!sameScanTarget(activeScanTargetRef.current, partial.rootPath, isWindows)) {
        return;
      }
      startTransition(() => {
        setReport(partial);
      });
    });
    const offDrop = events.folderDropped.on((droppedPath) => {
      if (droppedPath) {
        void handleScanRef.current(droppedPath);
      }
    });

    return () => {
      offScan();
      offPartial();
      offDrop();
    };
  }, [isWindows]);

  const handleCancelScan = useCallback(() => {
    void Sift.cancelScan();
  }, []);

  const handleResetCutoff = useCallback(() => {
    setCutoffDays(0);
  }, []);

  const handleChangeCutoffDays = useCallback((days: number) => {
    if (scanningRef.current) {
      userAdjustedDuringScanRef.current = true;
    }
    setCutoffDays(days);
  }, []);

  const handleChangeCleanFilter = useCallback((nextFilter: CleanFilter) => {
    if (scanningRef.current) {
      userAdjustedDuringScanRef.current = true;
    }
    setCleanFilter(nextFilter);
  }, []);

  return {
    selectedPath,
    report,
    setReport,
    cleanFilter,
    categoryChip,
    setCategoryChip,
    cutoffDays,
    scanning,
    scanProgress,
    handleScan,
    handleScanRef,
    handleCancelScan,
    handleResetCutoff,
    handleChangeCutoffDays,
    handleChangeCleanFilter,
  };
}
