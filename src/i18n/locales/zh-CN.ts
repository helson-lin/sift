import { baseName, type Messages } from "../types";

export const zhCN: Messages = {
  clean: "清理",
  organize: "整理",
  selectAll: "全选当前",
  clearSel: "清空",
  wheelTitle: "沉睡热力图",
  wheelHint: "点击或拖拽切点筛选",
  all: "全部",
  safe: "可清理",
  review: "待确认",
  dupes: "重复",
  largeFiles: "大文件",
  selectSafe: (n) => `选安全项 (${n})`,
  searchPlaceholder: "搜索文件名或后缀…",
  searchToggle: "搜索文件",
  sortSize: "按体积",
  sortOldest: "按沉睡",
  sortToggle: "切换排序方式",
  systemCaches: "macOS 缓存体检",
  systemCachesSub: "应用缓存 · Xcode · npm / Homebrew",
  largeFileShare: (pct) => `占目录 ${pct}`,
  clearGoLarge: "查看大文件",
  selectedSub: (n, total) => `已选 ${n} 项 · 目录共 ${total}`,
  orgSub: (g) => `预演归入 ${g} 个目录 · 支持撤销`,
  wheelDays: (d) => (d === 0 ? "全部" : d >= 365 ? "≥ 1年" : `≥ ${d}天`),
  wheelSummary: (n, sz) => `${n}项 · ${sz}`,
  wheelHoverDate: (dt, ago, n, sz) =>
    n > 0 ? `${dt} (${ago}天前) · ${n}项 · ${sz}` : `${dt} (${ago}天前) · 0项`,
  wheelHoverOlder: (minD, maxD, n, sz) =>
    n > 0
      ? `${minD === maxD ? `${minD}天前` : `${minD}–${maxD}天`} · ${n}项 · ${sz}`
      : `1年以上 · 0项`,
  wheelPreset: (d) =>
    d === 0 ? "全部" : d >= 365 ? "1年+" : d === 180 ? "半年" : `${d}天`,
  heat1y: "1年",
  heat6m: "半年",
  heatLess: "少",
  heatMore: "多",
  daysIdle: (d) => (d <= 0 ? "今天" : `${d} 天未动`),
  created: "创建日期",
  modified: "最后修改",
  accessed: "最近访问",
  daysAgo: (d) => (d <= 0 ? "今天" : d === 1 ? "昨天" : `${d}天前`),
  quickLook: "快速预览",
  quickLookShortcut: "空格",
  finder: "访达",
  protect: "加白名单",
  toggleDetails: "展开或收起详情",
  remove: "移除",
  reviewBtn: (n) => `核对 (${n})`,
  closeList: "收起清单",
  moveTrash: "移至废纸篓",
  confirmTrash: (n) => `确认移入 (${n})`,
  movingProg: (done, tot) => `正在移至废纸篓 ${done} / ${tot}…`,
  orgProg: (done, tot) => `正在归档整理 ${done} / ${tot}…`,
  cancel: "取消",
  tCanceled: "已停止当前操作",
  drawerTitle: "仅移至 macOS 废纸篓 · 可放回原处",
  blockedTag: "白名单拦截",
  orgStrategyTitle: "归档策略 · 预演预览",
  orgStat: (files, folders) => `${files} 文件 → ${folders} 目录`,
  byType: "按类型",
  byDate: "按年月",
  hybrid: "类型+年份",
  orgHint: "点击目录展开预演移动清单",
  undoLast: "撤销上次",
  orgFooterNote: "跳过白名单与 .app 套件",
  applyOrg: "执行整理",
  filesCount: (n) => `${n} 个文件`,
  moreFiles: (n) => `其余 ${n} 个文件`,
  showLess: "收起",
  orgSelectedNote: (a, b) => (a === b ? `${b} 个文件` : `已选 ${a} / ${b} 个`),
  orgEmptyTitle: "顶层目录已整洁",
  orgEmptySub: (skipped) => `没有需要归档的散落文件（已跳过 ${skipped} 个目录或白名单项）。`,
  pickFolder: "选择任意文件夹…",
  rescan: "重新扫描",
  quickFolders: {
    downloads: "下载",
    desktop: "桌面",
    documents: "文稿",
    pictures: "图片",
  },
  scanningStatus: (files, bytes) => `正在扫描 ${files} 项 · ${bytes}`,
  hashingStatus: "正在比对重复文件哈希…",
  dialogPickTitle: "选择要分析的文件夹",
  dialogPickMessage: "Sift 仅执行只读扫描，清理也仅移至 macOS 废纸篓，永不永久删除。",
  dialogPickBtn: "开始分析",
  dialogWhitelistTitle: "选择要加入白名单保护的目录",
  dialogWhitelistBtn: "加入保护",
  obTitle: "拖入文件夹开始分析",
  obSub: "自动扫描体积、创建与访问时间、重复副本，并支持一键整理归档。",
  obPick: "选择文件夹…",
  obQuickTitle: "快速开始",
  obSafeFoot: "只读扫描 · 清理仅移至 macOS 废纸篓，永不永久删除",
  obStartCheckup: "开始智能体检",
  obDropHint: "拖入任意文件夹，或点击选择目录扫描与整理",
  clearTitle: "非常干净",
  clearSub: (d) =>
    d > 0
      ? `超过 ${d} 天未动的区域没有待清理垃圾。`
      : "当前目录很整洁，未检测到冗余垃圾文件。",
  clearResetWheel: "查看全部 (0天)",
  clearGoOrg: "去智能整理",
  back: "返回",
  settingsTitle: "设置",
  reset: "恢复默认",
  done: "完成",
  settingsSavedNote: "修改立即生效并保存至本地",
  secGeneral: "通用与安全",
  langLabel: "界面语言",
  langSystem: (name) => `跟随系统 (${name})`,
  appearLabel: "界面外观",
  auto: "自动",
  light: "浅色",
  dark: "深色",
  delPolicy: ["删除安全策略", "永不永久删除，支持废纸篓还原"],
  trashOnly: "仅废纸篓",
  secRules: "分析规则阈值",
  secInstant: "即时生效",
  rInstaller: ["遗留安装包判定", ".dmg / .pkg / .xip 闲置天数"],
  rBuild: ["构建缓存闲置", "node_modules / target / .next"],
  rShot: ["陈旧截图与录屏", "系统截屏与录屏沉睡天数"],
  rStale: ["长期未动大文件", "连续未修改且未访问天数"],
  rLarge: ["大文件体积阈值", "超过此体积纳入大文件关注"],
  rDup: ["查重最小体积", "跳过极小文件以加快哈希比对"],
  rHidden: ["扫描隐藏文件", "开启后包含 .DS_Store、._* 等点文件"],
  unitDays: "天",
  secWhitelist: (n) => `白名单保护 (${n})`,
  addFolder: "添加目录",
  wlEmpty: "暂无自定义路径，可在文件行悬停点击盾牌图标快速保护",
  wlBuiltin: "内置系统保护：/System · ~/.ssh · Keychains",
  wlEnabled: "已启用",
  categories: {
    installer: "遗留安装包",
    build_cache: "构建缓存",
    app_cache: "应用缓存",
    dev_cache: "开发缓存",
    app_log: "应用日志",
    temp_log: "系统临时垃圾",
    stale_large: "长期未动大文件",
    old_screenshot: "陈旧截图与录屏",
    duplicate: "重复副本",
    empty_dir: "空文件夹",
  },
  badgeRebuildable: "可重建",
  badgeHasCopy: "有原件",
  badgeSafe: "可安全清",
  badgeCheck: "需确认",
  keptPrefix: "保留原件",
  explainCandidate: (item) => {
    switch (item.category) {
      case "build_cache":
        return item.safety === "safe"
          ? `可重新生成的构建/依赖目录（${item.name}），已 ${item.ageDaysModified} 天未更新，移入废纸篓后可随时还原构建。`
          : `体积较大的构建/依赖缓存（${item.name}），最近 ${item.ageDaysModified} 天内有变动，清理后可通过包管理器重新安装。`;
      case "duplicate": {
        const keep = baseName(item.relatedKeepPath);
        return keep
          ? `与「${keep}」SHA-256 校验完全一致。原件会保留，移走此副本可安全释放空间。`
          : "经 SHA-256 校验为完全一致的重复副本，清理后仍保留原文件。";
      }
      case "installer":
        return item.safety === "safe"
          ? `遗留安装包或镜像，已 ${item.ageDaysModified} 天未变动，通常完成安装后即可安全清理。`
          : `较近的安装包或压缩包（${item.ageDaysModified} 天前），建议确认已安装/解压后再移入废纸篓。`;
      case "temp_log":
        return item.name === ".DS_Store" || item.name.startsWith("._")
          ? "macOS 自动生成的目录元数据/AppleDouble 缓存文件，可安全清理。"
          : `临时文件、未完成下载或旧日志，最后更新于 ${item.ageDaysModified} 天前。`;
      case "old_screenshot":
        return `系统截图或录屏文件，创建于 ${item.ageDaysCreated} 天前，最近访问于 ${item.ageDaysAccessed} 天前。`;
      case "stale_large":
        return `体积较大且已 ${item.ageDaysModified} 天未修改、${item.ageDaysAccessed} 天未访问，建议按空格预览确认后再清理。`;
      case "app_cache":
        return `用户级应用缓存（${item.name}），最后更新于 ${item.ageDaysModified} 天前。应用运行时会自动按需重建。`;
      case "dev_cache":
        return item.safety === "safe"
          ? `开发编译或包管理器缓存（${item.name}），已 ${item.ageDaysModified} 天未变动，可安全移入废纸篓并随时重新拉取。`
          : `体积较大的开发归档或模型缓存（${item.name}），建议确认无需保留后再清理，避免重复下载。`;
      case "app_log":
        return `应用诊断与运行日志（${item.name}），最后更新于 ${item.ageDaysModified} 天前，可安全移入废纸篓。`;
      case "empty_dir":
        return `空文件夹，已 ${item.ageDaysModified} 天无内容更新。`;
      default:
        return `最后修改于 ${item.ageDaysModified} 天前。`;
    }
  },
  tScanDone: (files, sz) => `扫描完成 · ${files} 个文件 · 可释放 ${sz}`,
  tTrashed: (n, sz) => `已移至废纸篓 ${n} 项，释放 ${sz}`,
  tProtected: (name) => `已将「${name}」加入白名单保护`,
  tSaved: "设置已保存",
  tReset: "已恢复默认规则阈值",
  tOrgDone: (n) => `整理完成，已安全归档 ${n} 个文件`,
  tUndoDone: (n) => `已撤销整理，还原 ${n} 个文件`,
  tSelectAll: (n) => `已勾选 ${n} 项`,
  recentFolders: "最近使用",
  removeFromBatch: "移出本次清理",
  tTrashedPartial: (trashed, failed, sz) =>
    `已移至废纸篓 ${trashed} 项（${sz}），${failed} 项失败`,
  trashFailedTitle: (n) => `有 ${n} 项未能移入废纸篓`,
  dismiss: "知道了",
  orgIncludeDirs: "包含子文件夹",
  orgToggleGroup: (folder) => `全选或取消「${folder}」`,
  undoDetail: (folder, count) => `上次：${folder}（${count} 个文件）`,
  dupGroupMeta: (copies, sz) => `${copies} 份副本 · 可释放 ${sz}`,
  dupKeep: "保留",
  dupKeepThis: "改为保留",
  winMinimize: "最小化",
  winMaximize: "最大化",
  winRestore: "还原",
  winClose: "关闭",
  winQuickClean: "C 盘快速清理",
  winQuickCleanSub: "临时文件、浏览器与开发缓存、旧安装包",
  explorer: "资源管理器",
  secWatch: "后台自动整理",
  watchStatusActive: (n) => `监听中 · ${n}`,
  watchStatusPaused: "已暂停",
  watchStatusIdle: "未启用",
  watchPausedToggle: ["启用自动整理监听", "后台持续监听已添加文件夹的新增文件"],
  watchCloseToTrayMac: ["关闭窗口时隐藏到菜单栏", "点击关闭按钮时最小化到顶部菜单栏继续运行"],
  watchCloseToTrayWin: ["关闭窗口时隐藏到托盘", "点击关闭按钮时最小化到系统托盘继续运行"],
  watchOpenAtLogin: ["登录时自动启动", "开机后静默驻留后台并自动恢复监听"],
  watchNotify: ["系统通知提醒", "自动整理完成或发现待整理新文件时发送通知"],
  watchFoldersTitle: (n) => `监听文件夹（${n}）`,
  watchFoldersEmpty: "尚未添加监听文件夹。可添加「下载」或「桌面」以自动整理新落盘文件。",
  watchDialogTitle: "选择要后台监听的文件夹",
  watchDialogBtn: "添加监听",
  watchModeAuto: "自动整理",
  watchModeNotify: "仅发通知",
  watchDelay: "等待落盘",
  watchUnitSec: "秒",
  watchRuleActive: "监听中",
  watchRulePaused: "已暂停",
  watchRuleOff: "已关闭",
  watchRuleUnavailable: "路径不可用",
  watchActivityTitle: "最近自动整理记录",
  watchActivityClear: "清空",
  watchActivityNotifyTag: "待整理提醒",
  watchActivityUndone: "已撤回",
  watchActivityUndo: "撤回",
  watchHeaderTitle: "后台自动整理",
  tWatchRuleAdded: (name) => `已添加监听目录「${name}」`,
  tWatchUndone: (name) => `已撤回「${name}」的移动`,
  trayLabels: {
    openApp: "打开 Sift",
    pauseWatch: "暂停自动整理",
    resumeWatch: "恢复自动整理",
    statusWatching: "正在监听 {count} 个文件夹",
    statusPaused: "自动整理已暂停",
    statusIdle: "暂无活跃监听目录",
    undoLastAuto: "撤回上次整理（{name}）",
    quitApp: "彻底退出 Sift",
    notifAutoTitle: "已自动整理",
    notifAutoBody: "{name} → {target}",
    notifNotifyTitle: "发现可整理的新文件",
    notifNotifyBody: "{folder} 中新增 {name}",
  },
  smartCheckup: "智能体检",
  smartCheckupSub: "系统与开发缓存 · 常用目录",
  deepScanHome: "深度扫描 ~",
  deepScanHomeTitle: "全面扫描当前用户主目录（~）下的隐藏占用",
  disksLabel: "磁盘",
  diskFree: (free) => `剩 ${free}`,
  diskTooltip: (name, used, total, free) => `${name} · 已用 ${used} / ${total}（剩余 ${free}）`,
};
