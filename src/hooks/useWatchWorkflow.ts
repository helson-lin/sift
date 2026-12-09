import { useCallback, useEffect, useRef, useState } from "react";
import {
  Sift,
  events,
  type AppConfig,
  type WatchActivityEntry,
  type WatchRule,
  type WatchStatusSnapshot,
} from "../mygo";
import type { Messages } from "../i18n";
import { folderBaseName } from "../utils/format";

const EMPTY_WATCH_STATUS: WatchStatusSnapshot = {
  paused: false,
  activeCount: 0,
  openAtLogin: false,
  rules: [],
  recentActivity: [],
};

interface UseWatchWorkflowOptions {
  selectedPath: string;
  t: Messages;
  showToast: (msg: string) => void;
  setConfig: React.Dispatch<React.SetStateAction<AppConfig>>;
  onOpenWatchedFolder: (rootPath: string) => void;
  onRefreshCurrentFolder: (rootPath: string) => void;
}

export function useWatchWorkflow({
  selectedPath,
  t,
  showToast,
  setConfig,
  onOpenWatchedFolder,
  onRefreshCurrentFolder,
}: UseWatchWorkflowOptions) {
  const [watchStatus, setWatchStatus] = useState<WatchStatusSnapshot>(EMPTY_WATCH_STATUS);

  const selectedPathRef = useRef(selectedPath);
  selectedPathRef.current = selectedPath;
  const onOpenRef = useRef(onOpenWatchedFolder);
  onOpenRef.current = onOpenWatchedFolder;
  const onRefreshRef = useRef(onRefreshCurrentFolder);
  onRefreshRef.current = onRefreshCurrentFolder;

  // Keep Go tray menu and native notifications synchronized with active UI locale
  useEffect(() => {
    void Sift.setTrayLabels(t.trayLabels).catch(() => {});
  }, [t]);

  useEffect(() => {
    let mounted = true;
    void Sift.getWatchStatus()
      .then((snap) => {
        if (mounted) setWatchStatus(snap);
      })
      .catch(() => {});

    const offStatus = events.watchStatus.on((snap) => {
      setWatchStatus(snap);
      setConfig((prev) =>
        prev.watch.paused === snap.paused
          ? prev
          : { ...prev, watch: { ...prev.watch, paused: snap.paused } },
      );
    });
    const offActivity = events.watchActivity.on((entry: WatchActivityEntry) => {
      if (
        entry.mode === "auto" &&
        selectedPathRef.current &&
        selectedPathRef.current === entry.rootPath
      ) {
        onRefreshRef.current(entry.rootPath);
      }
    });
    const offOpen = events.watchOpenFolder.on((rootPath) => {
      if (rootPath) {
        onOpenRef.current(rootPath);
      }
    });

    return () => {
      mounted = false;
      offStatus();
      offActivity();
      offOpen();
    };
  }, []);

  const handleAddWatchRule = useCallback(async () => {
    try {
      const picked = await Sift.pickFolder({
        title: t.watchDialogTitle,
        message: t.dialogPickMessage,
        buttonLabel: t.watchDialogBtn,
      });
      if (!picked) return;
      const saved = await Sift.addWatchRule({
        id: "",
        path: picked,
        enabled: true,
        strategy: "by_type",
        mode: "auto",
        organizeDirs: false,
        includeHidden: false,
        delaySeconds: 5,
      });
      setConfig(saved);
      showToast(t.tWatchRuleAdded(folderBaseName(picked)));
    } catch (err) {
      showToast(String(err));
    }
  }, [setConfig, showToast, t]);

  const handleUpdateWatchRule = useCallback(
    async (rule: WatchRule) => {
      try {
        const saved = await Sift.updateWatchRule(rule);
        setConfig(saved);
      } catch (err) {
        showToast(String(err));
      }
    },
    [setConfig, showToast],
  );

  const handleRemoveWatchRule = useCallback(
    async (ruleID: string) => {
      try {
        const saved = await Sift.removeWatchRule(ruleID);
        setConfig(saved);
      } catch (err) {
        showToast(String(err));
      }
    },
    [setConfig, showToast],
  );

  const handleToggleWatchPaused = useCallback(
    async (paused: boolean) => {
      try {
        const saved = await Sift.setWatchPaused(paused);
        setConfig(saved);
      } catch (err) {
        showToast(String(err));
      }
    },
    [setConfig, showToast],
  );

  const handleUndoWatchActivity = useCallback(
    async (entry: WatchActivityEntry) => {
      try {
        const snap = await Sift.undoWatchActivity(entry.id);
        setWatchStatus(snap);
        showToast(t.tWatchUndone(entry.sourceName));
        if (
          selectedPathRef.current &&
          selectedPathRef.current === entry.rootPath
        ) {
          onRefreshRef.current(entry.rootPath);
        }
      } catch (err) {
        showToast(String(err));
      }
    },
    [showToast, t],
  );

  const handleClearWatchActivity = useCallback(async () => {
    try {
      const snap = await Sift.clearWatchActivity();
      setWatchStatus(snap);
    } catch (err) {
      showToast(String(err));
    }
  }, [showToast]);

  const handleSetOpenAtLogin = useCallback(
    async (enabled: boolean) => {
      try {
        const actual = await Sift.setOpenAtLogin(enabled);
        setWatchStatus((prev) => ({ ...prev, openAtLogin: actual }));
      } catch (err) {
        showToast(String(err));
      }
    },
    [showToast],
  );

  return {
    watchStatus,
    handleAddWatchRule,
    handleUpdateWatchRule,
    handleRemoveWatchRule,
    handleToggleWatchPaused,
    handleUndoWatchActivity,
    handleClearWatchActivity,
    handleSetOpenAtLogin,
  };
}
