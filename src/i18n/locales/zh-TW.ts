import { baseName, type Messages } from "../types";

export const zhTW: Messages = {
  clean: "清理",
  organize: "整理",
  selectAll: "全選目前",
  clearSel: "清除",
  wheelTitle: "沉睡熱力圖",
  wheelHint: "點擊或拖曳切點篩選",
  all: "全部",
  safe: "可清理",
  review: "待確認",
  dupes: "重複",
  largeFiles: "大檔案",
  selectSafe: (n) => `選安全項 (${n})`,
  searchPlaceholder: "搜尋檔名或副檔名…",
  searchToggle: "搜尋檔案",
  sortSize: "依容量",
  sortOldest: "依沉睡",
  sortToggle: "切換排序方式",
  systemCaches: "macOS 快取體檢",
  systemCachesSub: "應用快取 · Xcode · npm / Homebrew",
  largeFileShare: (pct) => `佔目錄 ${pct}`,
  clearGoLarge: "檢視大檔案",
  selectedSub: (n, total) => `已選 ${n} 項 · 目錄共 ${total}`,
  orgSub: (g) => `預覽歸入 ${g} 個資料夾 · 支援復原`,
  wheelDays: (d) => (d === 0 ? "全部" : d >= 365 ? "≥ 1年" : `≥ ${d}天`),
  wheelSummary: (n, sz) => `${n}項 · ${sz}`,
  wheelHoverDate: (dt, ago, n, sz) =>
    n > 0 ? `${dt} (${ago}天前) · ${n}項 · ${sz}` : `${dt} (${ago}天前) · 0項`,
  wheelHoverOlder: (minD, maxD, n, sz) =>
    n > 0
      ? `${minD === maxD ? `${minD}天前` : `${minD}–${maxD}天`} · ${n}項 · ${sz}`
      : `1年以上 · 0項`,
  wheelPreset: (d) =>
    d === 0 ? "全部" : d >= 365 ? "1年+" : d === 180 ? "半年" : `${d}天`,
  heat1y: "1年",
  heat6m: "半年",
  heatLess: "少",
  heatMore: "多",
  daysIdle: (d) => (d <= 0 ? "今天" : `${d} 天未動`),
  created: "建立日期",
  modified: "最後修改",
  accessed: "最近開啟",
  daysAgo: (d) => (d <= 0 ? "今天" : d === 1 ? "昨天" : `${d}天前`),
  quickLook: "快速預覽",
  quickLookShortcut: "空白鍵",
  finder: "Finder",
  protect: "加入保護",
  toggleDetails: "展開或收合詳情",
  remove: "移除",
  reviewBtn: (n) => `核對 (${n})`,
  closeList: "收合清單",
  moveTrash: "丟進垃圾桶",
  confirmTrash: (n) => `確認移入 (${n})`,
  movingProg: (done, tot) => `正在丟進垃圾桶 ${done} / ${tot}…`,
  orgProg: (done, tot) => `正在歸檔整理 ${done} / ${tot}…`,
  cancel: "取消",
  tCanceled: "已停止目前操作",
  drawerTitle: "僅移至 macOS 垃圾桶 · 支援還原",
  blockedTag: "已受保護",
  orgStrategyTitle: "歸檔策略 · 預覽模式",
  orgStat: (files, folders) => `${files} 檔案 → ${folders} 資料夾`,
  byType: "依類型",
  byDate: "依年月",
  hybrid: "類型+年份",
  orgHint: "點擊資料夾展開預覽移動清單",
  undoLast: "復原上次",
  orgFooterNote: "自動略過保護清單與 .app 套件",
  applyOrg: "執行整理",
  filesCount: (n) => `${n} 個檔案`,
  moreFiles: (n) => `其餘 ${n} 個檔案`,
  showLess: "收合",
  orgSelectedNote: (a, b) => (a === b ? `${b} 個檔案` : `已選 ${a} / ${b} 個`),
  orgEmptyTitle: "頂層目錄已整潔",
  orgEmptySub: (skipped) => `沒有需要歸檔的散落檔案（已略過 ${skipped} 個資料夾或保護項目）。`,
  pickFolder: "選擇任意資料夾…",
  rescan: "重新掃描",
  quickFolders: {
    downloads: "下載項目",
    desktop: "桌面",
    documents: "文件",
    pictures: "圖片",
  },
  scanningStatus: (files, bytes) => `正在掃描 ${files} 項 · ${bytes}`,
  hashingStatus: "正在比對重複檔案雜湊…",
  dialogPickTitle: "選擇要分析的資料夾",
  dialogPickMessage: "Sift 僅執行唯讀掃描，清理也只會移至 macOS 垃圾桶，絕不永久刪除。",
  dialogPickBtn: "開始分析",
  dialogWhitelistTitle: "選擇要加入白名單保護的資料夾",
  dialogWhitelistBtn: "加入保護",
  obTitle: "拖入資料夾開始分析",
  obSub: "自動掃描容量、建立與開啟時間、重複複本，並支援一鍵整理歸檔。",
  obPick: "選擇資料夾…",
  obQuickTitle: "快速開始",
  obSafeFoot: "唯讀掃描 · 清理僅移至 macOS 垃圾桶，絕不永久刪除",
  obStartCheckup: "開始智慧健檢",
  obDropHint: "拖入任意資料夾，或點擊選擇目錄掃描與整理",
  clearTitle: "非常乾淨",
  clearSub: (d) =>
    d > 0
      ? `超過 ${d} 天未動的區域沒有待清理檔案。`
      : "目前資料夾很整潔，未偵測到冗餘檔案。",
  clearResetWheel: "顯示全部 (0天)",
  clearGoOrg: "前往智慧整理",
  back: "返回",
  settingsTitle: "設定",
  reset: "重設預設值",
  done: "完成",
  settingsSavedNote: "變更會立即生效並儲存於本機",
  secGeneral: "一般與安全",
  langLabel: "介面語言",
  langSystem: (name) => `跟隨系統 (${name})`,
  appearLabel: "外觀主題",
  auto: "自動",
  light: "淺色",
  dark: "深色",
  delPolicy: ["刪除安全原則", "絕不永久刪除，一律移至垃圾桶"],
  trashOnly: "僅垃圾桶",
  secRules: "分析規則門檻",
  secInstant: "即時生效",
  rInstaller: ["遺留安裝程式", ".dmg / .pkg / .xip 閒置天數"],
  rBuild: ["建置快取閒置", "node_modules / target / .next"],
  rShot: ["陳舊截圖與錄影", "系統截圖與螢幕錄製沉睡天數"],
  rStale: ["長期未動大型檔案", "連續未修改且未開啟天數"],
  rLarge: ["大型檔案門檻", "超過此容量即納入大檔關注"],
  rDup: ["比對重複最小容量", "略過極小檔案以加速雜湊比對"],
  rHidden: ["掃描隱藏檔案", "開啟後包含 .DS_Store、._* 等點檔案"],
  unitDays: "天",
  secWhitelist: (n) => `白名單保護 (${n})`,
  addFolder: "新增資料夾",
  wlEmpty: "尚未設定保護路徑，可於檔案列點擊盾牌圖示快速加入",
  wlBuiltin: "內建系統保護：/System · ~/.ssh · Keychains",
  wlEnabled: "已啟用",
  categories: {
    installer: "遺留安裝檔",
    build_cache: "建置快取",
    app_cache: "應用快取",
    dev_cache: "開發快取",
    app_log: "應用日誌",
    temp_log: "系統暫存雜項",
    stale_large: "長期未動大檔",
    old_screenshot: "陳舊截圖與錄影",
    duplicate: "重複複本",
    empty_dir: "空白資料夾",
  },
  badgeRebuildable: "可重建",
  badgeHasCopy: "有原檔",
  badgeSafe: "可安全清",
  badgeCheck: "需確認",
  keptPrefix: "保留原檔",
  explainCandidate: (item) => {
    switch (item.category) {
      case "build_cache":
        return item.safety === "safe"
          ? `可重新產生的建置/相依目錄（${item.name}），已 ${item.ageDaysModified} 天未更新，移至垃圾桶後可隨時重建。`
          : `容量較大的建置/相依快取（${item.name}），最近 ${item.ageDaysModified} 天內有變動，清理後可透過套件管理器重新安裝。`;
      case "duplicate": {
        const keep = baseName(item.relatedKeepPath);
        return keep
          ? `與「${keep}」SHA-256 雜湊完全一致。原檔會保留，移走此複本可安全釋放空間。`
          : "經 SHA-256 比對為完全相同的重複複本，清理後仍保留原檔。";
      }
      case "installer":
        return item.safety === "safe"
          ? `遺留安裝程式或映像檔，已 ${item.ageDaysModified} 天未變動，安裝完成後通常可安全清理。`
          : `較新的安裝檔或壓縮檔（${item.ageDaysModified} 天前），建議確認已安裝/解壓縮後再移至垃圾桶。`;
      case "temp_log":
        return item.name === ".DS_Store" || item.name.startsWith("._")
          ? "macOS 自動產生的目錄中繼資料/AppleDouble 快取檔，可安全移除。"
          : `暫存檔、未完成下載或舊日誌，最後更新於 ${item.ageDaysModified} 天前。`;
      case "old_screenshot":
        return `系統截圖或螢幕錄影，建立於 ${item.ageDaysCreated} 天前，最近開啟於 ${item.ageDaysAccessed} 天前。`;
      case "stale_large":
        return `容量較大且已 ${item.ageDaysModified} 天未修改、${item.ageDaysAccessed} 天未開啟，建議按空白鍵預覽確認後再清理。`;
      case "app_cache":
        return `使用者應用程式快取（${item.name}），最後更新於 ${item.ageDaysModified} 天前。應用程式執行時會自動重建。`;
      case "dev_cache":
        return item.safety === "safe"
          ? `開發建置或套件管理器快取（${item.name}），已 ${item.ageDaysModified} 天未變動，可安全移至垃圾桶並隨時重建。`
          : `容量較大的開發封存或模型快取（${item.name}），建議確認不再需要後再清理，避免重複下載。`;
      case "app_log":
        return `應用程式診斷與執行日誌（${item.name}），最後更新於 ${item.ageDaysModified} 天前，可安全移至垃圾桶。`;
      case "empty_dir":
        return `空白資料夾，已 ${item.ageDaysModified} 天無內容更新。`;
      default:
        return `最後修改於 ${item.ageDaysModified} 天前。`;
    }
  },
  tScanDone: (files, sz) => `掃描完成 · ${files} 個檔案 · 可釋放 ${sz}`,
  tTrashed: (n, sz) => `已丟進垃圾桶 ${n} 項，釋放 ${sz}`,
  tProtected: (name) => `已將「${name}」加入白名單保護`,
  tSaved: "設定已儲存",
  tReset: "已還原預設規則門檻",
  tOrgDone: (n) => `整理完成，已安全歸檔 ${n} 個檔案`,
  tUndoDone: (n) => `已復原整理，還原 ${n} 個檔案`,
  tSelectAll: (n) => `已勾選 ${n} 項`,
  recentFolders: "最近使用",
  removeFromBatch: "移出本次清理",
  tTrashedPartial: (trashed, failed, sz) =>
    `已丟進垃圾桶 ${trashed} 項（${sz}），${failed} 項失敗`,
  trashFailedTitle: (n) => `有 ${n} 項無法移入垃圾桶`,
  dismiss: "知道了",
  orgIncludeDirs: "包含子資料夾",
  orgToggleGroup: (folder) => `全選或取消「${folder}」`,
  undoDetail: (folder, count) => `上次：${folder}（${count} 個檔案）`,
  dupGroupMeta: (copies, sz) => `${copies} 份副本 · 可釋放 ${sz}`,
  dupKeep: "保留",
  dupKeepThis: "改為保留",
  winMinimize: "最小化",
  winMaximize: "最大化",
  winRestore: "還原",
  winClose: "關閉",
  winQuickClean: "C 槽快速清理",
  winQuickCleanSub: "暫存檔、瀏覽器與開發快取、舊安裝程式",
  explorer: "檔案總管",
  secWatch: "背景自動整理",
  watchStatusActive: (n) => `監聽中 · ${n}`,
  watchStatusPaused: "已暫停",
  watchStatusIdle: "未啟用",
  watchPausedToggle: ["啟用自動整理監聽", "在背景持續監聽已加入資料夾的新檔案"],
  watchCloseToTrayMac: ["關閉視窗時隱藏至選單列", "點擊關閉按鈕時縮進頂部選單列繼續執行"],
  watchCloseToTrayWin: ["關閉視窗時隱藏至系統匣", "點擊關閉按鈕時縮進系統匣繼續執行"],
  watchOpenAtLogin: ["登入時自動啟動", "開機後靜默駐留背景並恢復監聽"],
  watchNotify: ["系統通知提醒", "自動整理完成或發現待整理新檔案時發送通知"],
  watchFoldersTitle: (n) => `監聽資料夾（${n}）`,
  watchFoldersEmpty: "尚未加入監聽資料夾。可加入「下載」或「桌面」以自動整理新檔案。",
  watchDialogTitle: "選擇要背景監聽的資料夾",
  watchDialogBtn: "加入監聽",
  watchModeAuto: "自動整理",
  watchModeNotify: "僅發通知",
  watchDelay: "等待寫入",
  watchUnitSec: "秒",
  watchRuleActive: "監聽中",
  watchRulePaused: "已暫停",
  watchRuleOff: "已關閉",
  watchRuleUnavailable: "路徑無法存取",
  watchActivityTitle: "最近自動整理紀錄",
  watchActivityClear: "清除",
  watchActivityNotifyTag: "待整理提醒",
  watchActivityUndone: "已復原",
  watchActivityUndo: "復原",
  watchHeaderTitle: "背景自動整理",
  tWatchRuleAdded: (name) => `已開始監聽「${name}」`,
  tWatchUndone: (name) => `已復原「${name}」的移動`,
  trayLabels: {
    openApp: "開啟 Sift",
    pauseWatch: "暫停自動整理",
    resumeWatch: "恢復自動整理",
    statusWatching: "正在監聽 {count} 個資料夾",
    statusPaused: "自動整理已暫停",
    statusIdle: "尚無啟用中的監聽資料夾",
    undoLastAuto: "復原上次整理（{name}）",
    quitApp: "完全結束 Sift",
    notifAutoTitle: "已自動整理",
    notifAutoBody: "{name} → {target}",
    notifNotifyTitle: "發現可整理的新檔案",
    notifNotifyBody: "{folder} 中新增 {name}",
  },
  smartCheckup: "智慧健檢",
  smartCheckupSub: "系統與開發快取 · 常用資料夾",
  deepScanHome: "深度掃描 ~",
  deepScanHomeTitle: "全面掃描目前使用者主目錄（~）下的隱藏空間占用",
  disksLabel: "磁碟",
  diskFree: (free) => `剩 ${free}`,
  diskTooltip: (name, used, total, free) => `${name} · 已用 ${used} / ${total}（剩餘 ${free}）`,
};
