import { baseName, type Messages } from "../types";

export const ko: Messages = {
  clean: "정리",
  organize: "분류",
  selectAll: "전체 선택",
  clearSel: "해제",
  wheelTitle: "휴면 히트맵",
  wheelHint: "클릭하거나 드래그하여 필터",
  all: "전체",
  safe: "안전",
  review: "확인 필요",
  dupes: "중복",
  largeFiles: "대용량",
  selectSafe: (n) => `안전 선택 (${n})`,
  searchPlaceholder: "파일명 또는 확장자 검색…",
  searchToggle: "파일 검색",
  sortSize: "크기순",
  sortOldest: "휴면순",
  sortToggle: "정렬 전환",
  systemCaches: "macOS 캐시 정리",
  systemCachesSub: "앱 캐시 · Xcode · npm / Homebrew",
  largeFileShare: (pct) => `폴더의 ${pct}`,
  clearGoLarge: "대용량 파일 보기",
  selectedSub: (n, total) => `${n}개 선택 · 총 ${total}`,
  orgSub: (g) => `${g}개 폴더로 미리보기 · 실행 취소 가능`,
  wheelDays: (d) => (d === 0 ? "전체" : d >= 365 ? "≥ 1년" : `≥ ${d}일`),
  wheelSummary: (n, sz) => `${n}개 · ${sz}`,
  wheelHoverDate: (dt, ago, n, sz) =>
    n > 0 ? `${dt} (${ago}일 전) · ${n}개 · ${sz}` : `${dt} (${ago}일 전) · 0개`,
  wheelHoverOlder: (minD, maxD, n, sz) =>
    n > 0
      ? `${minD === maxD ? `${minD}일 전` : `${minD}–${maxD}일`} · ${n}개 · ${sz}`
      : `1년+ · 0개`,
  wheelPreset: (d) =>
    d === 0 ? "전체" : d >= 365 ? "1년+" : d === 180 ? "6개월" : `${d}일`,
  heat1y: "1년",
  heat6m: "6개월",
  heatLess: "적음",
  heatMore: "많음",
  daysIdle: (d) => (d <= 0 ? "오늘" : `${d}일 미사용`),
  created: "생성일",
  modified: "수정일",
  accessed: "최근 열람",
  daysAgo: (d) => (d <= 0 ? "오늘" : d === 1 ? "어제" : `${d}일 전`),
  quickLook: "훑어보기",
  quickLookShortcut: "스페이스",
  finder: "Finder",
  protect: "보호 목록",
  toggleDetails: "세부 정보 토글",
  remove: "제거",
  reviewBtn: (n) => `검토 (${n})`,
  closeList: "목록 닫기",
  moveTrash: "휴지통으로 이동",
  confirmTrash: (n) => `이동 확인 (${n})`,
  movingProg: (done, tot) => `휴지통으로 이동 중 ${done} / ${tot}…`,
  orgProg: (done, tot) => `분류 정리 중 ${done} / ${tot}…`,
  cancel: "취소",
  tCanceled: "작업이 취소되었습니다",
  drawerTitle: "macOS 휴지통으로 이동 · 되돌리기 지원",
  blockedTag: "보호됨",
  orgStrategyTitle: "분류 규칙 · 사전 미리보기",
  orgStat: (files, folders) => `${files}개 파일 → ${folders}개 폴더`,
  byType: "유형별",
  byDate: "연월별",
  hybrid: "유형+연도",
  orgHint: "폴더를 클릭해 이동 목록 미리보기",
  undoLast: "실행 취소",
  orgFooterNote: "보호 목록 및 .app 번들 제외",
  applyOrg: "분류 실행",
  filesCount: (n) => `${n}개 파일`,
  moreFiles: (n) => `외 ${n}개 파일`,
  showLess: "접기",
  orgSelectedNote: (a, b) => (a === b ? `${b}개 파일` : `${a} / ${b}개`),
  orgEmptyTitle: "이미 깔끔합니다",
  orgEmptySub: (skipped) => `분류할 파일이 없습니다 (${skipped}개 폴더 또는 보호 항목 제외).`,
  pickFolder: "폴더 선택…",
  rescan: "다시 스캔",
  quickFolders: {
    downloads: "다운로드",
    desktop: "데스크탑",
    documents: "문서",
    pictures: "사진",
  },
  scanningStatus: (files, bytes) => `${files}개 스캔 중 · ${bytes}`,
  hashingStatus: "중복 파일 해시 비교 중…",
  dialogPickTitle: "분석할 폴더 선택",
  dialogPickMessage: "Sift는 읽기 전용으로 스캔하며 파일을 영구 삭제하지 않습니다.",
  dialogPickBtn: "분석하기",
  dialogWhitelistTitle: "보호 목록에 추가할 폴더 선택",
  dialogWhitelistBtn: "보호 추가",
  obTitle: "폴더를 놓아 분석 시작",
  obSub: "파일 크기, 생성·열람 날짜, 중복 복사본을 자동 분석하고 깔끔하게 분류합니다.",
  obPick: "폴더 선택…",
  obQuickTitle: "빠른 시작",
  obSafeFoot: "읽기 전용 스캔 · 항상 macOS 휴지통으로만 이동",
  obStartCheckup: "스마트 점검 시작",
  obDropHint: "폴더를 끌어놓거나 선택하여 스캔 및 정리",
  clearTitle: "아주 깔끔합니다",
  clearSub: (d) =>
    d > 0
      ? `${d}일 이상 휴면 상태인 불필요한 파일이 없습니다.`
      : "이 폴더에서 불필요한 파일이 발견되지 않았습니다.",
  clearResetWheel: "전체 보기 (0일)",
  clearGoOrg: "스마트 분류",
  back: "뒤로",
  settingsTitle: "설정",
  reset: "초기화",
  done: "완료",
  settingsSavedNote: "변경 사항이 즉시 로컬에 저장됩니다",
  secGeneral: "일반 및 안전",
  langLabel: "언어",
  langSystem: (name) => `시스템 기본 (${name})`,
  appearLabel: "화면 모드",
  auto: "자동",
  light: "라이트",
  dark: "다크",
  delPolicy: ["삭제 안전 정책", "영구 삭제 없이 항상 휴지통으로 이동"],
  trashOnly: "휴지통 전용",
  secRules: "분석 규칙 기준",
  secInstant: "즉시 적용",
  rInstaller: ["오래된 설치 파일", ".dmg / .pkg / .xip 경과 일수"],
  rBuild: ["휴면 빌드 캐시", "node_modules / target / .next"],
  rShot: ["오래된 스크린샷", "스크린샷·화면 기록 휴면 일수"],
  rStale: ["오래된 대용량 파일", "수정·열람 없이 경과한 일수"],
  rLarge: ["대용량 파일 기준", "이 용량 초과 시 대용량으로 표시"],
  rDup: ["중복 검사 최소 크기", "아주 작은 파일은 건너뛰어 고속화"],
  rHidden: ["숨김 파일 스캔", "켜면 .DS_Store 및 ._* 등 점 파일 포함"],
  unitDays: "일",
  secWhitelist: (n) => `보호 목록 (${n})`,
  addFolder: "폴더 추가",
  wlEmpty: "보호 경로가 없습니다. 파일 행의 방패 아이콘을 눌러 보호할 수 있습니다.",
  wlBuiltin: "기본 보호: /System · ~/.ssh · Keychains",
  wlEnabled: "활성",
  categories: {
    installer: "설치 파일",
    build_cache: "빌드 캐시",
    app_cache: "앱 캐시",
    dev_cache: "개발 캐시",
    app_log: "앱 로그",
    temp_log: "시스템 임시",
    stale_large: "오래된 대용량",
    old_screenshot: "오래된 스크린샷",
    duplicate: "중복 복사본",
    empty_dir: "빈 폴더",
  },
  badgeRebuildable: "재생성 가능",
  badgeHasCopy: "원본 유지",
  badgeSafe: "안전",
  badgeCheck: "확인 필요",
  keptPrefix: "원본",
  explainCandidate: (item) => {
    switch (item.category) {
      case "build_cache":
        return item.safety === "safe"
          ? `다시 생성 가능한 빌드/의존성 폴더(${item.name})로 ${item.ageDaysModified}일간 변경이 없었습니다. 안전하게 휴지통으로 옮길 수 있습니다.`
          : `대용량 빌드/의존성 캐시(${item.name}, ${item.ageDaysModified}일 전 수정). 패키지 매니저로 언제든 복원할 수 있습니다.`;
      case "duplicate": {
        const keep = baseName(item.relatedKeepPath);
        return keep
          ? `「${keep}」와 SHA-256이 완전히 일치하는 중복 파일입니다. 원본은 그대로 유지됩니다.`
          : "SHA-256이 완전히 일치하는 중복 복사본입니다. 원본을 유지한 채 안전하게 정리할 수 있습니다.";
      }
      case "installer":
        return item.safety === "safe"
          ? `설치 후 남은 macOS 설치 파일(${item.ageDaysModified}일간 미사용). 설치를 마쳤다면 안전하게 정리할 수 있습니다.`
          : `최근 설치 파일 또는 압축 파일(${item.ageDaysModified}일 전). 더 이상 필요 없는지 확인 후 이동하세요.`;
      case "temp_log":
        return item.name === ".DS_Store" || item.name.startsWith("._")
          ? "macOS가 자동 생성하는 메타데이터/AppleDouble 캐시 파일입니다. 안전하게 제거할 수 있습니다."
          : `임시 파일, 미완료 다운로드 또는 오래된 로그(${item.ageDaysModified}일 전 수정).`;
      case "old_screenshot":
        return `${item.ageDaysCreated}일 전 생성된 스크린샷/화면 기록(최근 열람: ${item.ageDaysAccessed}일 전).`;
      case "stale_large":
        return `${item.ageDaysModified}일간 수정 없음 · ${item.ageDaysAccessed}일간 미열람 대용량 파일입니다. 스페이스바로 미리 확인해 보세요.`;
      case "app_cache":
        return `사용자 앱 캐시(${item.name}, ${item.ageDaysModified}일 전 수정). 앱 실행 시 필요하면 자동으로 다시 생성됩니다.`;
      case "dev_cache":
        return item.safety === "safe"
          ? `개발 빌드/패키지 캐시(${item.name}, ${item.ageDaysModified}일간 미사용). 안전하게 휴지통으로 옮길 수 있습니다.`
          : `대용량 개발 아카이브 또는 모델 캐시(${item.name}). 재다운로드를 피하려면 먼저 확인하세요.`;
      case "app_log":
        return `앱 진단 및 실행 로그(${item.name}, ${item.ageDaysModified}일 전 수정). 안전하게 정리할 수 있습니다.`;
      case "empty_dir":
        return `${item.ageDaysModified}일간 변경 없는 빈 폴더입니다.`;
      default:
        return `${item.ageDaysModified}일 전 마지막 수정.`;
    }
  },
  tScanDone: (files, sz) => `${files}개 스캔 완료 · ${sz} 확보 가능`,
  tTrashed: (n, sz) => `${n}개 항목(${sz})을 휴지통으로 이동했습니다`,
  tProtected: (name) => `「${name}」을(를) 보호 목록에 추가했습니다`,
  tSaved: "설정이 저장되었습니다",
  tReset: "기본 규칙으로 복원했습니다",
  tOrgDone: (n) => `${n}개 파일을 안전하게 분류했습니다`,
  tUndoDone: (n) => `${n}개 파일을 원래 위치로 되돌렸습니다`,
  tSelectAll: (n) => `${n}개 항목을 선택했습니다`,
  recentFolders: "최근 폴더",
  removeFromBatch: "선택에서 제외",
  tTrashedPartial: (trashed, failed, sz) =>
    `${trashed}개(${sz}) 휴지통으로 이동 · ${failed}개 실패`,
  trashFailedTitle: (n) => `${n}개 항목을 휴지통으로 이동할 수 없습니다`,
  dismiss: "닫기",
  orgIncludeDirs: "폴더 포함",
  orgToggleGroup: (folder) => `${folder} 전체 선택/해제`,
  undoDetail: (folder, count) => `이전: ${folder} (${count}개 파일)`,
  dupGroupMeta: (copies, sz) => `복사본 ${copies}개 · ${sz} 확보 가능`,
  dupKeep: "유지",
  dupKeepThis: "이 파일 유지",
  winMinimize: "최소화",
  winMaximize: "최대화",
  winRestore: "이전 크기로 복원",
  winClose: "닫기",
  winQuickClean: "C 드라이브 빠른 정리",
  winQuickCleanSub: "임시 파일, 브라우저·개발 캐시, 설치 파일",
  explorer: "탐색기",
  secWatch: "백그라운드 자동 정리",
  watchStatusActive: (n) => `감시 중 · ${n}`,
  watchStatusPaused: "일시 중지",
  watchStatusIdle: "대기 중",
  watchPausedToggle: ["자동 정리 실행", "설정한 폴더의 새 파일을 백그라운드에서 감시"],
  watchCloseToTrayMac: ["창을 닫으면 메뉴 막대로 숨기기", "창을 닫아도 메뉴 막대에서 계속 실행"],
  watchCloseToTrayWin: ["창을 닫으면 트레이로 숨기기", "창을 닫아도 시스템 트레이에서 계속 실행"],
  watchOpenAtLogin: ["로그인 시 자동 시작", "로그인하면 백그라운드로 조용히 실행"],
  watchNotify: ["데스크톱 알림", "정리 완료 또는 새 파일 감지 시 알림 표시"],
  watchFoldersTitle: (n) => `감시 폴더 (${n})`,
  watchFoldersEmpty: "감시 중인 폴더가 없습니다. 다운로드 등을 추가하면 새 파일을 자동으로 정리합니다.",
  watchDialogTitle: "감시할 폴더 선택",
  watchDialogBtn: "폴더 감시",
  watchModeAuto: "자동 정리",
  watchModeNotify: "알림만",
  watchDelay: "대기 시간",
  watchUnitSec: "초",
  watchRuleActive: "감시 중",
  watchRulePaused: "일시 중지",
  watchRuleOff: "끔",
  watchRuleUnavailable: "사용 불가",
  watchActivityTitle: "최근 자동 정리 기록",
  watchActivityClear: "지우기",
  watchActivityNotifyTag: "정리 대기",
  watchActivityUndone: "되돌림",
  watchActivityUndo: "되돌리기",
  watchHeaderTitle: "백그라운드 자동 정리",
  tWatchRuleAdded: (name) => `「${name}」 감시를 시작했습니다`,
  tWatchUndone: (name) => `「${name}」 파일을 복원했습니다`,
  trayLabels: {
    openApp: "Sift 열기",
    pauseWatch: "자동 정리 일시 중지",
    resumeWatch: "자동 정리 다시 시작",
    statusWatching: "{count}개 폴더 감시 중",
    statusPaused: "자동 정리 일시 중지됨",
    statusIdle: "감시 폴더 없음",
    undoLastAuto: "마지막 작업 되돌리기 ({name})",
    quitApp: "Sift 종료",
    notifAutoTitle: "자동 정리 완료",
    notifAutoBody: "{name} → {target}",
    notifNotifyTitle: "정리할 수 있는 새 파일",
    notifNotifyBody: "{folder}의 {name}",
  },
  smartCheckup: "스마트 점검",
  smartCheckupSub: "캐시 및 주요 사용자 폴더",
  deepScanHome: "전체 홈 스캔 (~)",
  deepScanHomeTitle: "홈 디렉터리(~) 전체에서 숨은 대용량 항목 스캔",
  disksLabel: "디스크",
  diskFree: (free) => `${free} 남음`,
  diskTooltip: (name, used, total, free) => `${name} · ${used} / ${total} 사용 (${free} 여유)`,
};
