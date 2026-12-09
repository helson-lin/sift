import { baseName, type Messages } from "../types";

export const ja: Messages = {
  clean: "クリーン",
  organize: "整理",
  selectAll: "すべて選択",
  clearSel: "解除",
  wheelTitle: "休眠ヒートマップ",
  wheelHint: "クリックまたはドラッグで絞込",
  all: "すべて",
  safe: "安全",
  review: "要確認",
  dupes: "重複",
  largeFiles: "大容量",
  selectSafe: (n) => `安全のみ (${n})`,
  searchPlaceholder: "ファイル名や拡張子で絞込…",
  searchToggle: "検索",
  sortSize: "サイズ順",
  sortOldest: "休眠順",
  sortToggle: "並び替え切替",
  systemCaches: "macOS キャッシュ",
  systemCachesSub: "アプリ · Xcode · npm / Homebrew",
  largeFileShare: (pct) => `全体の ${pct}`,
  clearGoLarge: "大容量ファイルを見る",
  selectedSub: (n, total) => `${n} 件選択 · 合計 ${total}`,
  orgSub: (g) => `${g} フォルダへ分類プレビュー`,
  wheelDays: (d) => (d === 0 ? "すべて" : d >= 365 ? "1年以上" : `${d}日+`),
  wheelSummary: (n, sz) => `${n}件 · ${sz}`,
  wheelHoverDate: (dt, ago, n, sz) =>
    n > 0 ? `${dt} (${ago}日前) · ${n}件 · ${sz}` : `${dt} (${ago}日前) · 0件`,
  wheelHoverOlder: (minD, maxD, n, sz) =>
    n > 0
      ? `${minD === maxD ? `${minD}日前` : `${minD}–${maxD}日`} · ${n}件 · ${sz}`
      : `1年以上 · 0件`,
  wheelPreset: (d) =>
    d === 0 ? "全" : d >= 365 ? "1年+" : d === 180 ? "半年" : `${d}日`,
  heat1y: "1年",
  heat6m: "半年",
  heatLess: "小",
  heatMore: "大",
  daysIdle: (d) => (d <= 0 ? "今日" : `${d}日間未使用`),
  created: "作成日",
  modified: "更新日",
  accessed: "最終閲覧",
  daysAgo: (d) => (d <= 0 ? "今日" : d === 1 ? "昨日" : `${d}日前`),
  quickLook: "クイックルック",
  quickLookShortcut: "スペース",
  finder: "Finder",
  protect: "保護リスト",
  toggleDetails: "詳細を開閉",
  remove: "削除",
  reviewBtn: (n) => `確認 (${n})`,
  closeList: "閉じる",
  moveTrash: "ゴミ箱へ移動",
  confirmTrash: (n) => `移動を実行 (${n})`,
  movingProg: (done, tot) => `ゴミ箱へ移動中 ${done} / ${tot}…`,
  orgProg: (done, tot) => `整理中 ${done} / ${tot}…`,
  cancel: "中止",
  tCanceled: "処理を中止しました",
  drawerTitle: "macOS ゴミ箱へ移動 · 「戻す」に対応",
  blockedTag: "保護済み",
  orgStrategyTitle: "分類ルール · 事前プレビュー",
  orgStat: (files, folders) => `${files} 件 → ${folders} フォルダ`,
  byType: "種類別",
  byDate: "年月別",
  hybrid: "ハイブリッド",
  orgHint: "フォルダをクリックして移動先を確認",
  undoLast: "元に戻す",
  orgFooterNote: "保護リストと .app は除外",
  applyOrg: "整理を実行",
  filesCount: (n) => `${n} ファイル`,
  moreFiles: (n) => `他 ${n} ファイル`,
  showLess: "折りたたむ",
  orgSelectedNote: (a, b) => (a === b ? `${b} ファイル` : `${a} / ${b} 件`),
  orgEmptyTitle: "すでに整理済みです",
  orgEmptySub: (skipped) => `移動対象のファイルはありません（${skipped} 件をスキップ）。`,
  pickFolder: "フォルダを選択…",
  rescan: "再スキャン",
  quickFolders: {
    downloads: "ダウンロード",
    desktop: "デスクトップ",
    documents: "書類",
    pictures: "ピクチャ",
  },
  scanningStatus: (files, bytes) => `${files} 件スキャン中 · ${bytes}`,
  hashingStatus: "重複ハッシュを照合中…",
  dialogPickTitle: "分析するフォルダを選択",
  dialogPickMessage: "Sift は読み取り専用でスキャンし、ファイルを完全削除することはありません。",
  dialogPickBtn: "分析する",
  dialogWhitelistTitle: "保護リストに追加するフォルダを選択",
  dialogWhitelistBtn: "保護する",
  obTitle: "フォルダをドロップして分析",
  obSub: "サイズ・作成/閲覧日時・重複を自動解析し、散らかったファイルも整理します。",
  obPick: "フォルダを選択…",
  obQuickTitle: "クイック開始",
  obSafeFoot: "読み取り専用スキャン · 常に macOS ゴミ箱へ移動",
  obStartCheckup: "スマート診断を開始",
  obDropHint: "フォルダをドロップするか選択してスキャン・整理",
  clearTitle: "とてもきれいです",
  clearSub: (d) =>
    d > 0
      ? `${d}日以上休眠している不要ファイルはありません。`
      : "このフォルダに不要ファイルは見つかりませんでした。",
  clearResetWheel: "すべて表示 (0日)",
  clearGoOrg: "整理モードへ",
  back: "戻る",
  settingsTitle: "設定",
  reset: "初期化",
  done: "完了",
  settingsSavedNote: "変更は自動的にローカルへ保存されます",
  secGeneral: "一般・安全性",
  langLabel: "言語",
  langSystem: (name) => `システム設定 (${name})`,
  appearLabel: "外観",
  auto: "自動",
  light: "ライト",
  dark: "ダーク",
  delPolicy: ["削除ポリシー", "完全削除は行わず常にゴミ箱へ移動"],
  trashOnly: "ゴミ箱のみ",
  secRules: "分析ルールのしきい値",
  secInstant: "即時反映",
  rInstaller: ["古いインストーラ", ".dmg / .pkg / .xip の経過日数"],
  rBuild: ["休眠ビルドキャッシュ", "node_modules / target / .next"],
  rShot: ["古いスクリーンショット", "スクショ・画面収録の経過日数"],
  rStale: ["長期未使用の大容量ファイル", "更新・閲覧がない日数"],
  rLarge: ["大容量ファイル基準", "大容量アラートのしきい値"],
  rDup: ["重複検出の最小サイズ", "極小ファイルを除外して高速化"],
  rHidden: ["隠しファイルをスキャン", "オンにすると .DS_Store / ._* 等も含める"],
  unitDays: "日",
  secWhitelist: (n) => `保護リスト (${n})`,
  addFolder: "フォルダ追加",
  wlEmpty: "保護パスがありません。行の盾アイコンから追加できます。",
  wlBuiltin: "システム保護：/System · ~/.ssh · Keychains",
  wlEnabled: "有効",
  categories: {
    installer: "インストーラ",
    build_cache: "ビルドキャッシュ",
    app_cache: "アプリキャッシュ",
    dev_cache: "開発キャッシュ",
    app_log: "アプリログ",
    temp_log: "システム一時",
    stale_large: "長期未使用の大容量",
    old_screenshot: "古いスクショ/収録",
    duplicate: "重複コピー",
    empty_dir: "空フォルダ",
  },
  badgeRebuildable: "再構築可",
  badgeHasCopy: "原本あり",
  badgeSafe: "安全",
  badgeCheck: "要確認",
  keptPrefix: "原本",
  explainCandidate: (item) => {
    switch (item.category) {
      case "build_cache":
        return item.safety === "safe"
          ? `再生成可能なビルド/依存キャッシュ（${item.name}）。${item.ageDaysModified}日間更新されておらず、安全にゴミ箱へ移動できます。`
          : `大容量のビルド/依存キャッシュ（${item.name}、${item.ageDaysModified}日前に更新）。パッケージマネージャで再構築できます。`;
      case "duplicate": {
        const keep = baseName(item.relatedKeepPath);
        return keep
          ? `「${keep}」と SHA-256 が完全一致する重複ファイルです。原本はそのまま残ります。`
          : "SHA-256 が完全一致する重複コピーです。原本を残して安全に解放できます。";
      }
      case "installer":
        return item.safety === "safe"
          ? `不要なインストーラ/ディスクイメージ（${item.ageDaysModified}日間未使用）。インストール済みなら安全に削除できます。`
          : `最近のインストーラまたはアーカイブ（${item.ageDaysModified}日前）。使用済みか確認してから移動してください。`;
      case "temp_log":
        return item.name === ".DS_Store" || item.name.startsWith("._")
          ? "macOS が自動生成するメタデータ/キャッシュファイルです。安全に削除できます。"
          : `一時ファイル・未完了ダウンロードまたは古いログ（${item.ageDaysModified}日前に更新）。`;
      case "old_screenshot":
        return `${item.ageDaysCreated}日前に作成されたスクショ/画面収録（最終閲覧：${item.ageDaysAccessed}日前）。`;
      case "stale_large":
        return `${item.ageDaysModified}日間更新なし・${item.ageDaysAccessed}日間未閲覧の大容量ファイルです。スペースキーでプレビュー確認をおすすめします。`;
      case "app_cache":
        return `アプリのユーザーキャッシュ（${item.name}、${item.ageDaysModified}日前に更新）。必要に応じて自動再生成されます。`;
      case "dev_cache":
        return item.safety === "safe"
          ? `開発ビルド/パッケージキャッシュ（${item.name}、${item.ageDaysModified}日間未使用）。安全にゴミ箱へ移動できます。`
          : `大容量の開発アーカイブまたはモデルキャッシュ（${item.name}）。再ダウンロードを避けたい場合は確認してください。`;
      case "app_log":
        return `アプリの診断/実行ログ（${item.name}、${item.ageDaysModified}日前に更新）。安全に削除できます。`;
      case "empty_dir":
        return `${item.ageDaysModified}日間変更のない空フォルダです。`;
      default:
        return `${item.ageDaysModified}日前に最終更新。`;
    }
  },
  tScanDone: (files, sz) => `${files} 件スキャン完了 · ${sz} 解放可能`,
  tTrashed: (n, sz) => `${n} 件 (${sz}) をゴミ箱へ移動しました`,
  tProtected: (name) => `「${name}」を保護リストに追加しました`,
  tSaved: "設定を保存しました",
  tReset: "デフォルト設定に戻しました",
  tOrgDone: (n) => `${n} ファイルを安全に整理しました`,
  tUndoDone: (n) => `${n} ファイルを元の場所に戻しました`,
  tSelectAll: (n) => `${n} 件を選択しました`,
  recentFolders: "最近使ったフォルダ",
  removeFromBatch: "選択から除外",
  tTrashedPartial: (trashed, failed, sz) =>
    `${trashed} 件 (${sz}) をゴミ箱へ移動 · ${failed} 件失敗`,
  trashFailedTitle: (n) => `${n} 件をゴミ箱へ移動できませんでした`,
  dismiss: "閉じる",
  orgIncludeDirs: "フォルダを含める",
  orgToggleGroup: (folder) => `${folder} の全項目を切り替え`,
  undoDetail: (folder, count) => `前回: ${folder} (${count} ファイル)`,
  dupGroupMeta: (copies, sz) => `${copies} 件の重複 · ${sz} 解放可能`,
  dupKeep: "保持",
  dupKeepThis: "これを保持",
  winMinimize: "最小化",
  winMaximize: "最大化",
  winRestore: "元のサイズに戻す",
  winClose: "閉じる",
  winQuickClean: "C ドライブ クイック整理",
  winQuickCleanSub: "一時ファイル・ブラウザ/開発キャッシュ・インストーラ",
  explorer: "エクスプローラー",
  secWatch: "バックグラウンド自動整理",
  watchStatusActive: (n) => `監視中 · ${n}`,
  watchStatusPaused: "一時停止中",
  watchStatusIdle: "待機中",
  watchPausedToggle: ["自動整理を実行中", "設定したフォルダの新規ファイルをバックグラウンド監視"],
  watchCloseToTrayMac: ["閉じたらメニューバーに隠す", "ウィンドウを閉じてもバックグラウンドで常駐します"],
  watchCloseToTrayWin: ["閉じたらトレイに隠す", "ウィンドウを閉じてもシステムトレイで常駐します"],
  watchOpenAtLogin: ["ログイン時に自動起動", "サインイン時にサイレント起動して監視を再開"],
  watchNotify: ["デスクトップ通知", "整理完了や新しいファイルの検出時に通知します"],
  watchFoldersTitle: (n) => `監視フォルダ (${n})`,
  watchFoldersEmpty: "監視フォルダがまだありません。「ダウンロード」などを追加すると自動で整理されます。",
  watchDialogTitle: "監視するフォルダを選択",
  watchDialogBtn: "監視を追加",
  watchModeAuto: "自動整理",
  watchModeNotify: "通知のみ",
  watchDelay: "待機時間",
  watchUnitSec: "秒",
  watchRuleActive: "監視中",
  watchRulePaused: "停止中",
  watchRuleOff: "オフ",
  watchRuleUnavailable: "利用不可",
  watchActivityTitle: "最近の自動整理履歴",
  watchActivityClear: "消去",
  watchActivityNotifyTag: "整理待ち通知",
  watchActivityUndone: "元に戻済",
  watchActivityUndo: "元に戻す",
  watchHeaderTitle: "バックグラウンド自動整理",
  tWatchRuleAdded: (name) => `「${name}」の監視を開始しました`,
  tWatchUndone: (name) => `「${name}」を元の場所に戻しました`,
  trayLabels: {
    openApp: "Sift を開く",
    pauseWatch: "自動整理を一時停止",
    resumeWatch: "自動整理を再開",
    statusWatching: "{count} フォルダを監視中",
    statusPaused: "自動整理は一時停止中",
    statusIdle: "監視フォルダなし",
    undoLastAuto: "直前を取り消す ({name})",
    quitApp: "Sift を終了",
    notifAutoTitle: "自動整理しました",
    notifAutoBody: "{name} → {target}",
    notifNotifyTitle: "整理できる新しいファイル",
    notifNotifyBody: "{folder}: {name}",
  },
  smartCheckup: "スマート診断",
  smartCheckupSub: "キャッシュと主要フォルダ",
  deepScanHome: "詳細スキャン ~",
  deepScanHomeTitle: "ホームフォルダ (~) 全体を詳しくスキャン",
  disksLabel: "ディスク",
  diskFree: (free) => `空き ${free}`,
  diskTooltip: (name, used, total, free) => `${name} · ${used} / ${total} 使用中（空き ${free}）`,
};
