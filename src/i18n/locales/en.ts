import { baseName, type Messages } from "../types";

export const en: Messages = {
  clean: "Clean",
  organize: "Organize",
  selectAll: "Select all",
  clearSel: "Clear",
  wheelTitle: "Dormancy heatmap",
  wheelHint: "Click or drag cutoff",
  all: "All",
  safe: "Safe",
  review: "Review",
  dupes: "Dupes",
  largeFiles: "Large",
  selectSafe: (n) => `Select safe (${n})`,
  searchPlaceholder: "Filter name or .ext…",
  searchToggle: "Search files",
  sortSize: "Size",
  sortOldest: "Oldest",
  sortToggle: "Switch sort order",
  systemCaches: "macOS Caches",
  systemCachesSub: "App caches · Xcode · npm / Homebrew",
  largeFileShare: (pct) => `${pct} of folder`,
  clearGoLarge: "View Large Files",
  selectedSub: (n, total) => `${n} selected · ${total} total`,
  orgSub: (g) => `Preview ${g} folders · undoable`,
  wheelDays: (d) => (d === 0 ? "All" : d >= 365 ? "≥ 1y" : `≥ ${d}d`),
  wheelSummary: (n, sz) => `${n} · ${sz}`,
  wheelHoverDate: (dt, ago, n, sz) =>
    n > 0 ? `${dt} (${ago}d) · ${n} · ${sz}` : `${dt} (${ago}d) · 0`,
  wheelHoverOlder: (minD, maxD, n, sz) =>
    n > 0
      ? `${minD === maxD ? `${minD}d` : `${minD}–${maxD}d`} · ${n} · ${sz}`
      : `1y+ · 0`,
  wheelPreset: (d) => (d === 0 ? "All" : d >= 365 ? "1y+" : `${d}d`),
  heat1y: "1y",
  heat6m: "6m",
  heatLess: "Less",
  heatMore: "More",
  daysIdle: (d) => (d <= 0 ? "Today" : `${d}d idle`),
  created: "Created",
  modified: "Modified",
  accessed: "Opened",
  daysAgo: (d) => (d <= 0 ? "Today" : d === 1 ? "Yesterday" : `${d}d ago`),
  quickLook: "Quick Look",
  quickLookShortcut: "Space",
  finder: "Finder",
  protect: "Whitelist",
  toggleDetails: "Toggle details",
  remove: "Remove",
  reviewBtn: (n) => `Review (${n})`,
  closeList: "Hide list",
  moveTrash: "Move to Trash",
  confirmTrash: (n) => `Confirm Trash (${n})`,
  movingProg: (done, tot) => `Moving to Trash ${done} / ${tot}…`,
  orgProg: (done, tot) => `Organizing ${done} / ${tot}…`,
  cancel: "Cancel",
  tCanceled: "Operation canceled",
  drawerTitle: "Moves to macOS Trash · Put Back supported",
  blockedTag: "Whitelisted",
  orgStrategyTitle: "Strategy · Dry-run preview",
  orgStat: (files, folders) => `${files} files → ${folders} folders`,
  byType: "By Type",
  byDate: "By Date",
  hybrid: "Hybrid",
  orgHint: "Click folder to preview moves",
  undoLast: "Undo last",
  orgFooterNote: "Skips whitelist & .app bundles",
  applyOrg: "Apply Organize",
  filesCount: (n) => `${n} files`,
  moreFiles: (n) => `+ ${n} more files`,
  showLess: "Show less",
  orgSelectedNote: (a, b) => (a === b ? `${b} files` : `${a} of ${b} files`),
  orgEmptyTitle: "Already tidy",
  orgEmptySub: (skipped) => `No loose files to move (${skipped} folders or protected items skipped).`,
  pickFolder: "Choose folder…",
  rescan: "Rescan",
  quickFolders: {
    downloads: "Downloads",
    desktop: "Desktop",
    documents: "Documents",
    pictures: "Pictures",
  },
  scanningStatus: (files, bytes) => `Scanning ${files} files · ${bytes}`,
  hashingStatus: "Checking duplicate hashes…",
  dialogPickTitle: "Choose a folder to inspect",
  dialogPickMessage: "Sift performs a read-only scan and never permanently deletes files.",
  dialogPickBtn: "Inspect",
  dialogWhitelistTitle: "Protect folder in whitelist",
  dialogWhitelistBtn: "Protect",
  obTitle: "Drop a folder to inspect",
  obSub: "Analyze file sizes, creation & access dates, duplicates, and tidy loose files.",
  obPick: "Choose Folder…",
  obQuickTitle: "Quick start",
  obSafeFoot: "Read-only scan · Only moves items to macOS Trash",
  clearTitle: "All clear",
  clearSub: (d) =>
    d > 0
      ? `No dormant clutter found over ${d} days.`
      : "This folder looks tidy with no junk detected.",
  clearResetWheel: "Show All (0d)",
  clearGoOrg: "Try Organize",
  back: "Back",
  settingsTitle: "Settings",
  reset: "Reset",
  done: "Done",
  settingsSavedNote: "Saved locally · applies immediately",
  secGeneral: "General & Safety",
  langLabel: "Language",
  langSystem: (name) => `System (${name})`,
  appearLabel: "Appearance",
  auto: "Auto",
  light: "Light",
  dark: "Dark",
  delPolicy: ["Deletion policy", "Never deletes permanently; always uses Trash"],
  trashOnly: "Trash Only",
  secRules: "Analysis rules",
  secInstant: "Instant",
  rInstaller: ["Old installers", ".dmg / .pkg / .xip idle days"],
  rBuild: ["Idle build caches", "node_modules / target / .next"],
  rShot: ["Old screenshots", "Screenshots & recordings idle days"],
  rStale: ["Stale large files", "Days untouched (modified & opened)"],
  rLarge: ["Large file threshold", "Flag files above this size"],
  rDup: ["Min duplicate size", "Skip tiny files for faster hashing"],
  rHidden: ["Scan hidden files", ".DS_Store & ._* are always detected"],
  unitDays: "d",
  secWhitelist: (n) => `Whitelist (${n})`,
  addFolder: "Add folder",
  wlEmpty: "No custom paths yet. Hover any row and click the shield icon to protect it.",
  wlBuiltin: "Built-in guards: /System · ~/.ssh · Keychains",
  wlEnabled: "Active",
  categories: {
    installer: "Old installer",
    build_cache: "Build cache",
    app_cache: "App cache",
    dev_cache: "Dev cache",
    app_log: "App logs",
    temp_log: "macOS clutter",
    stale_large: "Stale large file",
    old_screenshot: "Old screenshot",
    duplicate: "Duplicate copy",
    empty_dir: "Empty folder",
  },
  badgeRebuildable: "Rebuildable",
  badgeHasCopy: "Has copy",
  badgeSafe: "Safe",
  badgeCheck: "Check",
  keptPrefix: "Kept",
  explainCandidate: (item) => {
    switch (item.category) {
      case "build_cache":
        return item.safety === "safe"
          ? `Rebuildable build/dependency folder (${item.name}), untouched for ${item.ageDaysModified} days. Safe to trash and regenerate anytime.`
          : `Large build/dependency cache (${item.name}), modified ${item.ageDaysModified}d ago. Can be regenerated via your package manager.`;
      case "duplicate": {
        const keep = baseName(item.relatedKeepPath);
        return keep
          ? `Byte-identical SHA-256 copy of "${keep}". Original file stays untouched if you trash this duplicate.`
          : "Byte-identical SHA-256 duplicate copy. Safe to trash while keeping the original.";
      }
      case "installer":
        return item.safety === "safe"
          ? `Leftover macOS installer/package, untouched for ${item.ageDaysModified} days. Usually safe to remove once installed.`
          : `Recent installer or archive (${item.ageDaysModified}d old). Confirm you no longer need it before trashing.`;
      case "temp_log":
        return item.name === ".DS_Store" || item.name.startsWith("._")
          ? "macOS Finder metadata / AppleDouble cache file. Safe to remove."
          : `Temporary, incomplete download, or log file last updated ${item.ageDaysModified}d ago.`;
      case "old_screenshot":
        return `Screenshot or screen recording created ${item.ageDaysCreated}d ago, last opened ${item.ageDaysAccessed}d ago.`;
      case "stale_large":
        return `Large file untouched for ${item.ageDaysModified}d (last opened ${item.ageDaysAccessed}d ago). Review with Quick Look before trashing.`;
      case "app_cache":
        return `User application cache (${item.name}), last updated ${item.ageDaysModified}d ago. Apps regenerate this automatically when needed.`;
      case "dev_cache":
        return item.safety === "safe"
          ? `Developer build or package cache (${item.name}), untouched for ${item.ageDaysModified}d. Safely regeneratable anytime.`
          : `Large developer archive or model cache (${item.name}). Confirm before trashing if you want to avoid re-downloading.`;
      case "app_log":
        return `Application diagnostic or runtime logs (${item.name}), updated ${item.ageDaysModified}d ago. Safe to move to Trash.`;
      case "empty_dir":
        return `Empty folder with no changes for ${item.ageDaysModified} days.`;
      default:
        return `Last modified ${item.ageDaysModified} days ago.`;
    }
  },
  tScanDone: (files, sz) => `Scanned ${files} files · ${sz} reclaimable`,
  tTrashed: (n, sz) => `Moved ${n} items (${sz}) to Trash`,
  tProtected: (name) => `Added "${name}" to whitelist`,
  tSaved: "Settings saved",
  tReset: "Restored default rules",
  tOrgDone: (n) => `Organized ${n} files safely`,
  tUndoDone: (n) => `Restored ${n} files to original locations`,
  tSelectAll: (n) => `Selected ${n} items`,
  recentFolders: "Recent",
  removeFromBatch: "Remove from selection",
  tTrashedPartial: (trashed, failed, sz) =>
    `Moved ${trashed} items (${sz}) to Trash · ${failed} failed`,
  trashFailedTitle: (n) => `${n} items could not be moved to Trash`,
  dismiss: "Dismiss",
  orgIncludeDirs: "Include folders",
  orgToggleGroup: (folder) => `Toggle all in ${folder}`,
  undoDetail: (folder, count) => `Last: ${folder} (${count} files)`,
  dupGroupMeta: (copies, sz) => `${copies} copies · ${sz} reclaimable`,
  dupKeep: "Keep",
  dupKeepThis: "Keep this",
  winMinimize: "Minimize",
  winMaximize: "Maximize",
  winRestore: "Restore",
  winClose: "Close",
  winQuickClean: "C: Quick Clean",
  winQuickCleanSub: "Temp files, browser & dev caches, installers",
  explorer: "Explorer",
};
