export type Locale =
  | "en"
  | "zh-CN"
  | "zh-TW"
  | "ja"
  | "ko"
  | "de"
  | "fr"
  | "es";

export type LangPreference = "system" | Locale;

export interface LocaleMeta {
  code: Locale;
  nativeLabel: string;
}

export interface CandidateExplainInput {
  category: string;
  safety: string;
  name: string;
  ageDaysCreated: number;
  ageDaysModified: number;
  ageDaysAccessed: number;
  relatedKeepPath?: string;
}

export interface Messages {
  clean: string;
  organize: string;
  selectAll: string;
  clearSel: string;
  wheelTitle: string;
  wheelHint: string;
  all: string;
  safe: string;
  review: string;
  dupes: string;
  largeFiles: string;
  selectSafe: (n: number) => string;
  searchPlaceholder: string;
  searchToggle: string;
  sortSize: string;
  sortOldest: string;
  sortToggle: string;
  systemCaches: string;
  systemCachesSub: string;
  largeFileShare: (pct: string) => string;
  clearGoLarge: string;
  selectedSub: (n: number, totalSize: string) => string;
  orgSub: (groups: number) => string;
  wheelDays: (d: number) => string;
  wheelSummary: (count: number, size: string) => string;
  wheelHoverDate: (dateLabel: string, daysAgo: number, count: number, size: string) => string;
  wheelHoverOlder: (minDay: number, maxDay: number, count: number, size: string) => string;
  wheelPreset: (d: number) => string;
  heat1y: string;
  heat6m: string;
  heatLess: string;
  heatMore: string;
  daysIdle: (d: number) => string;
  created: string;
  modified: string;
  accessed: string;
  daysAgo: (d: number) => string;
  quickLook: string;
  quickLookShortcut: string;
  finder: string;
  protect: string;
  toggleDetails: string;
  remove: string;
  reviewBtn: (n: number) => string;
  closeList: string;
  moveTrash: string;
  confirmTrash: (n: number) => string;
  movingProg: (done: number, total: number) => string;
  orgProg: (done: number, total: number) => string;
  cancel: string;
  tCanceled: string;
  drawerTitle: string;
  blockedTag: string;
  orgStrategyTitle: string;
  orgStat: (files: number, folders: number) => string;
  byType: string;
  byDate: string;
  hybrid: string;
  orgHint: string;
  undoLast: string;
  orgFooterNote: string;
  applyOrg: string;
  filesCount: (n: number) => string;
  moreFiles: (n: number) => string;
  showLess: string;
  orgSelectedNote: (active: number, total: number) => string;
  orgEmptyTitle: string;
  orgEmptySub: (skipped: number) => string;
  pickFolder: string;
  rescan: string;
  quickFolders: Record<string, string>;
  scanningStatus: (files: number, bytes: string) => string;
  hashingStatus: string;
  // Native macOS dialogs
  dialogPickTitle: string;
  dialogPickMessage: string;
  dialogPickBtn: string;
  dialogWhitelistTitle: string;
  dialogWhitelistBtn: string;
  // Onboarding & All Clear
  obTitle: string;
  obSub: string;
  obPick: string;
  obQuickTitle: string;
  obSafeFoot: string;
  obStartCheckup: string;
  obDropHint: string;
  clearTitle: string;
  clearSub: (days: number) => string;
  clearResetWheel: string;
  clearGoOrg: string;
  // Settings
  back: string;
  settingsTitle: string;
  reset: string;
  done: string;
  settingsSavedNote: string;
  secGeneral: string;
  langLabel: string;
  langSystem: (detectedNativeName: string) => string;
  appearLabel: string;
  auto: string;
  light: string;
  dark: string;
  delPolicy: [string, string];
  trashOnly: string;
  secRules: string;
  secInstant: string;
  rInstaller: [string, string];
  rBuild: [string, string];
  rShot: [string, string];
  rStale: [string, string];
  rLarge: [string, string];
  rDup: [string, string];
  rHidden: [string, string];
  unitDays: string;
  secWhitelist: (n: number) => string;
  addFolder: string;
  wlEmpty: string;
  wlBuiltin: string;
  wlEnabled: string;
  // Categories, At-a-Glance Importance Pills & Dynamic Explanations
  categories: Record<string, string>;
  badgeRebuildable: string;
  badgeHasCopy: string;
  badgeSafe: string;
  badgeCheck: string;
  keptPrefix: string;
  explainCandidate: (item: CandidateExplainInput) => string;
  // Toasts
  tScanDone: (files: number, reclaimable: string) => string;
  tTrashed: (n: number, size: string) => string;
  tProtected: (name: string) => string;
  tSaved: string;
  tReset: string;
  tOrgDone: (n: number) => string;
  tUndoDone: (n: number) => string;
  tSelectAll: (n: number) => string;
  // Usability enhancements
  recentFolders: string;
  removeFromBatch: string;
  tTrashedPartial: (trashed: number, failed: number, size: string) => string;
  trashFailedTitle: (n: number) => string;
  dismiss: string;
  orgIncludeDirs: string;
  orgToggleGroup: (folder: string) => string;
  undoDetail: (folder: string, count: number) => string;
  dupGroupMeta: (copies: number, size: string) => string;
  dupKeep: string;
  dupKeepThis: string;
  // Window Controls (non-macOS)
  winMinimize: string;
  winMaximize: string;
  winRestore: string;
  winClose: string;
  // Windows C-drive Quick Clean
  winQuickClean: string;
  winQuickCleanSub: string;
  explorer: string;
  // Background Auto-Organize & Tray
  secWatch: string;
  watchStatusActive: (n: number) => string;
  watchStatusPaused: string;
  watchStatusIdle: string;
  watchPausedToggle: [string, string];
  watchCloseToTrayMac: [string, string];
  watchCloseToTrayWin: [string, string];
  watchOpenAtLogin: [string, string];
  watchNotify: [string, string];
  watchFoldersTitle: (n: number) => string;
  watchFoldersEmpty: string;
  watchDialogTitle: string;
  watchDialogBtn: string;
  watchModeAuto: string;
  watchModeNotify: string;
  watchDelay: string;
  watchUnitSec: string;
  watchRuleActive: string;
  watchRulePaused: string;
  watchRuleOff: string;
  watchRuleUnavailable: string;
  watchActivityTitle: string;
  watchActivityClear: string;
  watchActivityNotifyTag: string;
  watchActivityUndone: string;
  watchActivityUndo: string;
  watchHeaderTitle: string;
  tWatchRuleAdded: (name: string) => string;
  tWatchUndone: (name: string) => string;
  trayLabels: {
    openApp: string;
    pauseWatch: string;
    resumeWatch: string;
    statusWatching: string;
    statusPaused: string;
    statusIdle: string;
    undoLastAuto: string;
    quitApp: string;
    notifAutoTitle: string;
    notifAutoBody: string;
    notifNotifyTitle: string;
    notifNotifyBody: string;
  };
  // Disk-first pinned strip & Smart Checkup
  smartCheckup: string;
  smartCheckupSub: string;
  deepScanHome: string;
  deepScanHomeTitle: string;
  disksLabel: string;
  diskFree: (free: string) => string;
  diskTooltip: (name: string, used: string, total: string, free: string) => string;
}

export function baseName(p?: string): string {
  if (!p) return "";
  const clean = p.replace(/[/\\]+$/, "");
  const idx = Math.max(clean.lastIndexOf("/"), clean.lastIndexOf("\\"));
  return idx >= 0 ? clean.slice(idx + 1) : clean;
}
