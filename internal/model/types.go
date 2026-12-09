package model

// RuleConfig controls the heuristics used by the junk file analyzer.
type RuleConfig struct {
	InstallerAgeDays      int   `json:"installerAgeDays"`
	StaleFileDays         int   `json:"staleFileDays"`
	BuildArtifactIdleDays int   `json:"buildArtifactIdleDays"`
	OldScreenshotDays     int   `json:"oldScreenshotDays"`
	LargeFileMB           int64 `json:"largeFileMB"`
	DuplicateMinKB        int64 `json:"duplicateMinKB"`
	IncludeHidden         bool  `json:"includeHidden"`
}

// AppConfig is persisted user configuration (whitelist + analysis rules + watch + UI prefs).
type AppConfig struct {
	Language      string      `json:"language"` // "en" | "zh" | "ja"
	Theme         string      `json:"theme"`    // "system" | "light" | "dark"
	Whitelist     []string    `json:"whitelist"`
	RecentFolders []string    `json:"recentFolders"`
	Rules         RuleConfig  `json:"rules"`
	Watch         WatchConfig `json:"watch"`
}

// TaskProgress streams live progress for batch Trash or Organize operations.
type TaskProgress struct {
	Kind    string `json:"kind"` // "trash" | "organize"
	Done    int    `json:"done"`
	Total   int    `json:"total"`
	Current string `json:"current"`
}

// QuickFolder describes a well-known macOS folder shortcut.
type QuickFolder struct {
	ID     string `json:"id"`
	Label  string `json:"label"`
	Path   string `json:"path"`
	Exists bool   `json:"exists"`
}

// ScanProgress is emitted over MyGo events while a scan is running.
type ScanProgress struct {
	Stage        string `json:"stage"`
	ScannedFiles int    `json:"scannedFiles"`
	ScannedDirs  int    `json:"scannedDirs"`
	TotalBytes   int64  `json:"totalBytes"`
	CurrentPath  string `json:"currentPath"`
}

// ScanRequest configures a directory scan.
type ScanRequest struct {
	Path string `json:"path"`
}

// FileEntry represents a scanned file, macOS bundle, or heavy build directory.
type FileEntry struct {
	Path             string `json:"path"`
	RelPath          string `json:"relPath"`
	Name             string `json:"name"`
	Ext              string `json:"ext"`
	Size             int64  `json:"size"`
	IsDir            bool   `json:"isDir"`
	IsBundle         bool   `json:"isBundle"`
	IsBuildArtifact  bool   `json:"isBuildArtifact"`
	ChildCount       int    `json:"childCount"`
	CreatedAt        string `json:"createdAt"`
	ModifiedAt       string `json:"modifiedAt"`
	AccessedAt       string `json:"accessedAt"`
	CreatedAtUnix    int64  `json:"createdAtUnix"`
	ModifiedAtUnix   int64  `json:"modifiedAtUnix"`
	AccessedAtUnix   int64  `json:"accessedAtUnix"`
	AgeDaysCreated   int    `json:"ageDaysCreated"`
	AgeDaysModified  int    `json:"ageDaysModified"`
	AgeDaysAccessed  int    `json:"ageDaysAccessed"`
	TypeGroup        string `json:"typeGroup"`
	Protected        bool   `json:"protected"`
}

// FolderSizeItem represents size breakdown for a direct child of the scanned folder.
type FolderSizeItem struct {
	Name       string  `json:"name"`
	Path       string  `json:"path"`
	Size       int64   `json:"size"`
	FileCount  int     `json:"fileCount"`
	IsDir      bool    `json:"isDir"`
	Percent    float64 `json:"percent"`
	ModifiedAt string  `json:"modifiedAt"`
}

// TypeSizeItem aggregates size and count by file type category.
type TypeSizeItem struct {
	Category string  `json:"category"`
	Label    string  `json:"label"`
	Size     int64   `json:"size"`
	Count    int     `json:"count"`
	Percent  float64 `json:"percent"`
}

// JunkCandidate is a file or folder flagged for cleanup with score and reasons.
type JunkCandidate struct {
	Path            string   `json:"path"`
	RelPath         string   `json:"relPath"`
	Name            string   `json:"name"`
	Size            int64    `json:"size"`
	IsDir           bool     `json:"isDir"`
	Category        string   `json:"category"`
	CategoryLabel   string   `json:"categoryLabel"`
	Safety          string   `json:"safety"` // "safe" | "review" | "caution"
	Score           int      `json:"score"`  // 0..100
	Reasons         []string `json:"reasons"`
	CreatedAt       string   `json:"createdAt"`
	ModifiedAt      string   `json:"modifiedAt"`
	AccessedAt      string   `json:"accessedAt"`
	AgeDaysCreated  int      `json:"ageDaysCreated"`
	AgeDaysModified int      `json:"ageDaysModified"`
	AgeDaysAccessed int      `json:"ageDaysAccessed"`
	RelatedKeepPath string   `json:"relatedKeepPath,omitempty"`
}

// DuplicateFileItem is a member inside a duplicate file group.
type DuplicateFileItem struct {
	Path       string `json:"path"`
	RelPath    string `json:"relPath"`
	Name       string `json:"name"`
	Size       int64  `json:"size"`
	CreatedAt  string `json:"createdAt"`
	ModifiedAt string `json:"modifiedAt"`
	Recommend  string `json:"recommend"` // "keep" | "clean"
}

// DuplicateGroup groups files with identical content hash.
type DuplicateGroup struct {
	Hash          string              `json:"hash"`
	Size          int64               `json:"size"`
	Reclaimable   int64               `json:"reclaimable"`
	FileCount     int                 `json:"fileCount"`
	Files         []DuplicateFileItem `json:"files"`
}

// ScanSummary provides top-level dashboard metrics.
type ScanSummary struct {
	TotalFiles            int   `json:"totalFiles"`
	TotalDirs             int   `json:"totalDirs"`
	TotalSize             int64 `json:"totalSize"`
	JunkCount             int   `json:"junkCount"`
	JunkTotalSize         int64 `json:"junkTotalSize"`
	SafeJunkCount         int   `json:"safeJunkCount"`
	SafeJunkSize          int64 `json:"safeJunkSize"`
	ReviewJunkCount       int   `json:"reviewJunkCount"`
	ReviewJunkSize        int64 `json:"reviewJunkSize"`
	DuplicateGroupCount   int   `json:"duplicateGroupCount"`
	DuplicateReclaimable  int64 `json:"duplicateReclaimable"`
	LargeFileCount        int   `json:"largeFileCount"`
	ProtectedSkippedCount int   `json:"protectedSkippedCount"`
	DurationMs            int64 `json:"durationMs"`
}

// ScanReport is the full result of scanning and analyzing a folder.
type ScanReport struct {
	RootPath        string           `json:"rootPath"`
	ScannedAt       string           `json:"scannedAt"`
	Summary         ScanSummary      `json:"summary"`
	FolderBreakdown []FolderSizeItem `json:"folderBreakdown"`
	TypeBreakdown   []TypeSizeItem   `json:"typeBreakdown"`
	JunkCandidates  []JunkCandidate  `json:"junkCandidates"`
	LargestFiles    []FileEntry      `json:"largestFiles"`
	DuplicateGroups []DuplicateGroup `json:"duplicateGroups"`
	Errors          []string         `json:"errors"`
}

// CleanupPreviewItem describes one item before moving it to Trash.
type CleanupPreviewItem struct {
	Path      string `json:"path"`
	Name      string `json:"name"`
	Size      int64  `json:"size"`
	IsDir     bool   `json:"isDir"`
	Blocked   bool   `json:"blocked"`
	BlockNote string `json:"blockNote,omitempty"`
}

// CleanupPreview summarizes what will be moved to macOS Trash.
type CleanupPreview struct {
	TotalCount   int                  `json:"totalCount"`
	AllowedCount int                  `json:"allowedCount"`
	BlockedCount int                  `json:"blockedCount"`
	TotalSize    int64                `json:"totalSize"`
	Items        []CleanupPreviewItem `json:"items"`
}

// TrashItemResult reports the result of trashing a single path.
type TrashItemResult struct {
	Path    string `json:"path"`
	Size    int64  `json:"size"`
	Success bool   `json:"success"`
	Error   string `json:"error,omitempty"`
}

// TrashBatchResult reports the result of a batch move-to-Trash operation.
type TrashBatchResult struct {
	TrashedCount   int               `json:"trashedCount"`
	FailedCount    int               `json:"failedCount"`
	ReclaimedBytes int64             `json:"reclaimedBytes"`
	Results        []TrashItemResult `json:"results"`
}

// DialogPrompt passes localized labels from the frontend to native macOS file dialogs.
type DialogPrompt struct {
	Title       string `json:"title,omitempty"`
	Message     string `json:"message,omitempty"`
	ButtonLabel string `json:"buttonLabel,omitempty"`
}

// OrganizeRequest configures how a folder should be organized.
type OrganizeRequest struct {
	RootPath      string `json:"rootPath"`
	Strategy      string `json:"strategy"` // "by_type" | "by_date" | "hybrid"
	IncludeHidden bool   `json:"includeHidden"`
	OrganizeDirs  bool   `json:"organizeDirs"`
	Language      string `json:"language,omitempty"` // effective resolved locale (e.g. "zh-CN", "ja", "de")
}

// OrganizeAction describes a single planned file move.
type OrganizeAction struct {
	SourcePath     string `json:"sourcePath"`
	SourceName     string `json:"sourceName"`
	TargetPath     string `json:"targetPath"`
	TargetRelPath  string `json:"targetRelPath"`
	TargetFolder   string `json:"targetFolder"`
	Category       string `json:"category"`
	Size           int64  `json:"size"`
	ModifiedAt     string `json:"modifiedAt"`
	ConflictRename bool   `json:"conflictRename"`
}

// OrganizeGroupSummary summarizes how many files go into each destination folder.
type OrganizeGroupSummary struct {
	FolderName string `json:"folderName"`
	FileCount  int    `json:"fileCount"`
	TotalSize  int64  `json:"totalSize"`
}

// OrganizePlan is the dry-run preview before applying folder organization.
type OrganizePlan struct {
	PlanID       string                 `json:"planId"`
	RootPath     string                 `json:"rootPath"`
	Strategy     string                 `json:"strategy"`
	TotalFiles   int                    `json:"totalFiles"`
	TotalSize    int64                  `json:"totalSize"`
	SkippedCount int                    `json:"skippedCount"`
	Groups       []OrganizeGroupSummary `json:"groups"`
	Actions      []OrganizeAction       `json:"actions"`
}

// OrganizeApplyRequest applies a previewed plan, optionally excluding unchecked files.
type OrganizeApplyRequest struct {
	PlanID        string   `json:"planId"`
	ExcludedPaths []string `json:"excludedPaths"`
}

// OrganizeApplyResult reports the outcome of applying or undoing an organize plan.
type OrganizeApplyResult struct {
	MovedCount  int      `json:"movedCount"`
	FailedCount int      `json:"failedCount"`
	BatchID     string   `json:"batchId"`
	Errors      []string `json:"errors"`
}

// UndoStatus reports whether an organize operation can be undone.
type UndoStatus struct {
	CanUndo     bool   `json:"canUndo"`
	LastBatchID string `json:"lastBatchId,omitempty"`
	RootPath    string `json:"rootPath,omitempty"`
	MovedCount  int    `json:"movedCount,omitempty"`
	CreatedAt   string `json:"createdAt,omitempty"`
}

// WatchRule configures background folder watching and auto-organization for a folder.
type WatchRule struct {
	ID            string `json:"id"`
	Path          string `json:"path"`
	Enabled       bool   `json:"enabled"`
	Strategy      string `json:"strategy"` // "by_type" | "by_date" | "hybrid"
	Mode          string `json:"mode"`     // "auto" | "notify"
	OrganizeDirs  bool   `json:"organizeDirs"`
	IncludeHidden bool   `json:"includeHidden"`
	DelaySeconds  int    `json:"delaySeconds"`
}

// WatchConfig configures background watcher behavior and watched folder rules.
type WatchConfig struct {
	Configured  bool        `json:"configured,omitempty"`
	Paused      bool        `json:"paused"`
	CloseToTray bool        `json:"closeToTray"`
	Notify      bool        `json:"notify"`
	Rules       []WatchRule `json:"rules"`
}

// WatchRuleStatus reports live runtime status for a watched folder rule.
type WatchRuleStatus struct {
	RuleID       string `json:"ruleId"`
	Path         string `json:"path"`
	Active       bool   `json:"active"`
	PendingCount int    `json:"pendingCount"`
	LastError    string `json:"lastError,omitempty"`
	LastEventAt  string `json:"lastEventAt,omitempty"`
}

// WatchActivityEntry records an automatic move or notification triggered by a watcher.
type WatchActivityEntry struct {
	ID          string   `json:"id"`
	RuleID      string   `json:"ruleId"`
	RootPath    string   `json:"rootPath"`
	Mode        string   `json:"mode"` // "auto" | "notify"
	SourcePath  string   `json:"sourcePath"`
	SourceName  string   `json:"sourceName"`
	TargetPath  string   `json:"targetPath,omitempty"`
	TargetRel   string   `json:"targetRel,omitempty"`
	CreatedDirs []string `json:"createdDirs,omitempty"`
	Timestamp   string   `json:"timestamp"`
	Undone      bool     `json:"undone,omitempty"`
}

// WatchStatusSnapshot provides current background watcher state and recent activity to the UI.
type WatchStatusSnapshot struct {
	Paused         bool                 `json:"paused"`
	ActiveCount    int                  `json:"activeCount"`
	OpenAtLogin    bool                 `json:"openAtLogin"`
	Rules          []WatchRuleStatus    `json:"rules"`
	RecentActivity []WatchActivityEntry `json:"recentActivity"`
}

// DiskVolume describes a mounted local or external disk volume and its scan entry point.
type DiskVolume struct {
	ID         string  `json:"id"`
	Name       string  `json:"name"`
	Path       string  `json:"path"`
	ScanTarget string  `json:"scanTarget"`
	IsSystem   bool    `json:"isSystem"`
	TotalBytes int64   `json:"totalBytes"`
	UsedBytes  int64   `json:"usedBytes"`
	FreeBytes  int64   `json:"freeBytes"`
	UsedPct    float64 `json:"usedPct"`
}

// TrayLabels holds localized menu bar / tray and notification copy sent from the frontend.
type TrayLabels struct {
	OpenApp          string `json:"openApp"`
	PauseWatch       string `json:"pauseWatch"`
	ResumeWatch      string `json:"resumeWatch"`
	StatusWatching   string `json:"statusWatching"`
	StatusPaused     string `json:"statusPaused"`
	StatusIdle       string `json:"statusIdle"`
	UndoLastAuto     string `json:"undoLastAuto"`
	QuitApp          string `json:"quitApp"`
	NotifAutoTitle   string `json:"notifAutoTitle"`
	NotifAutoBody    string `json:"notifAutoBody"`
	NotifNotifyTitle string `json:"notifNotifyTitle"`
	NotifNotifyBody  string `json:"notifNotifyBody"`
}
