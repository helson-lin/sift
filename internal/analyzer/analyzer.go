package analyzer

import (
	"fmt"
	"path/filepath"
	"sort"
	"strings"
	"time"

	"sift/internal/model"
	"sift/internal/scanner"
)

var (
	installerExts = map[string]bool{
		".dmg": true, ".pkg": true, ".mpkg": true, ".iso": true, ".xip": true,
		".msi": true, ".msix": true, ".appx": true,
	}
	archiveExts = map[string]bool{
		".zip": true, ".tar": true, ".gz": true, ".tgz": true, ".rar": true, ".7z": true, ".bz2": true, ".xz": true,
	}
	tempExts = map[string]bool{
		".tmp": true, ".temp": true, ".crdownload": true, ".part": true,
		".download": true, ".swp": true, ".swo": true, ".bak": true, ".orig": true,
	}
	mediaScreenshotExts = map[string]bool{
		".png": true, ".jpg": true, ".jpeg": true, ".webp": true, ".heic": true, ".mov": true, ".mp4": true,
	}
)

// SnapshotMeta holds scan-level counters and post-walk breakdowns for a partial or final report.
type SnapshotMeta struct {
	TotalFiles            int
	TotalDirs             int
	TotalSize             int64
	ProtectedSkippedCount int
	Duration              time.Duration
	FolderBreakdown       []model.FolderSizeItem
	TypeBreakdown         []model.TypeSizeItem
	DuplicateGroups       []model.DuplicateGroup
	Errors                []string
}

// Builder incrementally scores scanned entries and builds partial or final ScanReports.
type Builder struct {
	rootPath         string
	scannedAt        time.Time
	cfg              model.AppConfig
	largeBytes       int64
	isInboxDir       bool
	candidatesByPath map[string]model.JunkCandidate
	largest          []model.FileEntry
	largestPaths     map[string]bool
	minLargest       int64
	largeFileCount   int
}

func isInboxPath(p string) bool {
	lower := strings.ToLower(filepath.ToSlash(p))
	return strings.Contains(lower, "/downloads") || strings.Contains(lower, "/desktop")
}

// NewBuilder initializes an incremental report builder for rootPath.
func NewBuilder(rootPath string, scannedAt time.Time, cfg model.AppConfig) *Builder {
	largeBytes := cfg.Rules.LargeFileMB * 1024 * 1024
	if largeBytes <= 0 {
		largeBytes = 100 * 1024 * 1024
	}
	return &Builder{
		rootPath:         rootPath,
		scannedAt:        scannedAt,
		cfg:              cfg,
		largeBytes:       largeBytes,
		isInboxDir:       isInboxPath(rootPath),
		candidatesByPath: make(map[string]model.JunkCandidate, 64),
		largest:          make([]model.FileEntry, 0, 160),
		largestPaths:     make(map[string]bool, 160),
	}
}

func (b *Builder) upsert(c model.JunkCandidate) {
	existing, ok := b.candidatesByPath[c.Path]
	if !ok {
		b.candidatesByPath[c.Path] = c
		return
	}
	// Keep higher-priority safety/score and merge unique reasons.
	if safetyRank(c.Safety) < safetyRank(existing.Safety) || (safetyRank(c.Safety) == safetyRank(existing.Safety) && c.Score > existing.Score) {
		c.Reasons = mergeUnique(c.Reasons, existing.Reasons)
		if c.RelatedKeepPath == "" {
			c.RelatedKeepPath = existing.RelatedKeepPath
		}
		b.candidatesByPath[c.Path] = c
	} else {
		existing.Reasons = mergeUnique(existing.Reasons, c.Reasons)
		if existing.RelatedKeepPath == "" {
			existing.RelatedKeepPath = c.RelatedKeepPath
		}
		b.candidatesByPath[c.Path] = existing
	}
}

func (b *Builder) trimLargest() {
	sort.Slice(b.largest, func(i, j int) bool {
		if b.largest[i].Size != b.largest[j].Size {
			return b.largest[i].Size > b.largest[j].Size
		}
		return b.largest[i].Path < b.largest[j].Path
	})
	if len(b.largest) > 150 {
		b.largest = b.largest[:150]
	}
	if len(b.largest) == 150 {
		b.minLargest = b.largest[149].Size
	} else {
		b.minLargest = 0
	}
}

func (b *Builder) addLargest(e model.FileEntry) {
	if e.Size <= 0 || e.Path == "" || b.largestPaths[e.Path] {
		return
	}
	if e.Size >= b.largeBytes {
		b.largeFileCount++
	}
	if len(b.largest) < 150 || e.Size >= b.minLargest {
		b.largestPaths[e.Path] = true
		b.largest = append(b.largest, e)
		if len(b.largest) >= 300 {
			b.trimLargest()
		}
	}
}

// AddExternalCandidate merges a pre-scored candidate (such as a system cache entry) into the builder.
func (b *Builder) AddExternalCandidate(c model.JunkCandidate) {
	if c.Path == "" {
		return
	}
	b.upsert(c)
}

// AddExternalLarge merges a pre-built FileEntry into the largest-files list (deduplicated by path).
func (b *Builder) AddExternalLarge(e model.FileEntry) {
	if e.Protected {
		return
	}
	b.addLargest(e)
}

// AddEntries scores a batch of scanned file/bundle/build-dir entries.
func (b *Builder) AddEntries(entries []model.FileEntry) {
	for _, e := range entries {
		b.AddEntry(e)
	}
}

// AddEntry scores a single scanned file, bundle, or build directory entry.
func (b *Builder) AddEntry(e model.FileEntry) {
	if e.Protected {
		return
	}

	b.addLargest(e)

	rules := b.cfg.Rules

	// A. Heavy build artifacts & dependency caches
	if e.IsBuildArtifact {
		idleDays := e.AgeDaysModified
		if idleDays >= rules.BuildArtifactIdleDays {
			b.upsert(newCandidate(e, "build_cache", "构建与依赖缓存", "safe", clampScore(84+minInt(idleDays/15, 12)), []string{
				fmt.Sprintf("属于可重新生成的构建/依赖目录（%s），含 %d 个文件", e.Name, e.ChildCount),
				fmt.Sprintf("目录及所属项目已 %d 天未更新（阈值 %d 天）", idleDays, rules.BuildArtifactIdleDays),
			}))
		} else if e.Size >= 50*1024*1024 {
			b.upsert(newCandidate(e, "build_cache", "构建与依赖缓存", "review", 66, []string{
				fmt.Sprintf("体积较大的构建/依赖缓存（%s，共 %d 个文件）", e.Name, e.ChildCount),
				fmt.Sprintf("最近 %d 天有修改，清理后可通过包管理器重新还原", idleDays),
			}))
		}
		return
	}

	if e.IsDir {
		return
	}

	lowerName := strings.ToLower(e.Name)

	// B. macOS / Windows clutter & temporary files
	if e.Name == ".DS_Store" || strings.HasPrefix(e.Name, "._") || lowerName == "thumbs.db" {
		b.upsert(newCandidate(e, "temp_log", "系统临时垃圾", "safe", 98, []string{
			"系统自动生成的目录元数据/缩略图缓存文件，可安全清理",
		}))
		return
	}
	if tempExts[e.Ext] || strings.HasSuffix(lowerName, "~") {
		score := 92
		reasons := []string{
			fmt.Sprintf("临时或未完成下载文件（%s）", e.Ext),
		}
		if e.AgeDaysModified >= 1 {
			reasons = append(reasons, fmt.Sprintf("最后更新于 %d 天前", e.AgeDaysModified))
		} else {
			score = 72
			reasons = append(reasons, "今天刚刚修改过，建议确认没有程序正在写入")
		}
		safety := "safe"
		if e.AgeDaysModified == 0 {
			safety = "review"
		}
		b.upsert(newCandidate(e, "temp_log", "系统临时垃圾", safety, score, reasons))
		return
	}
	if e.Ext == ".log" && (e.AgeDaysModified >= 7 || e.Size >= 10*1024*1024) {
		b.upsert(newCandidate(e, "temp_log", "系统临时垃圾", "safe", 88, []string{
			fmt.Sprintf("日志文件（创建于 %d 天前，最后更新于 %d 天前）", e.AgeDaysCreated, e.AgeDaysModified),
		}))
		return
	}

	// C. Installers (.dmg / .pkg / .iso / .xip)
	if installerExts[e.Ext] {
		age := minNonNeg(e.AgeDaysModified, e.AgeDaysAccessed)
		if e.AgeDaysModified >= rules.InstallerAgeDays {
			b.upsert(newCandidate(e, "installer", "遗留安装包", "safe", clampScore(86+minInt(e.AgeDaysModified/20, 10)), []string{
				fmt.Sprintf("macOS 安装镜像/安装包（%s），通常安装完即可清理", e.Ext),
				fmt.Sprintf("创建于 %d 天前，最后修改于 %d 天前（超过 %d 天阈值）", e.AgeDaysCreated, e.AgeDaysModified, rules.InstallerAgeDays),
			}))
		} else {
			b.upsert(newCandidate(e, "installer", "遗留安装包", "review", clampScore(60+minInt(age, 12)), []string{
				fmt.Sprintf("近期下载的安装包（%s），创建于 %d 天前", e.Ext, e.AgeDaysCreated),
				"若已完成安装，可直接移至废纸篓释放空间",
			}))
		}
	}

	// D. Old compressed archives in Downloads / Desktop
	if archiveExts[e.Ext] && (b.isInboxDir || isInboxPath(e.Path)) && e.AgeDaysModified >= rules.InstallerAgeDays*2 && e.Size >= 5*1024*1024 {
		b.upsert(newCandidate(e, "installer", "遗留安装包", "review", 74, []string{
			fmt.Sprintf("位于下载/桌面目录的陈旧压缩包（%s）", e.Ext),
			fmt.Sprintf("已 %d 天未修改，可能已解压使用完毕", e.AgeDaysModified),
		}))
	}

	// E. Old macOS screenshots & screen recordings
	if isScreenshotName(e.Name) && mediaScreenshotExts[e.Ext] && e.AgeDaysCreated >= rules.OldScreenshotDays {
		safety := "review"
		score := 76
		if e.AgeDaysCreated >= rules.OldScreenshotDays*2 && e.AgeDaysAccessed >= rules.OldScreenshotDays {
			safety = "safe"
			score = 86
		}
		b.upsert(newCandidate(e, "old_screenshot", "陈旧截图与录屏", safety, score, []string{
			"识别为系统截图/录屏文件",
			fmt.Sprintf("创建于 %d 天前，最近访问于 %d 天前", e.AgeDaysCreated, e.AgeDaysAccessed),
		}))
	}

	// F. Stale large files (never auto-marked safe; always "review")
	if e.Size >= b.largeBytes {
		untouchedDays := minNonNeg(e.AgeDaysModified, e.AgeDaysAccessed)
		if untouchedDays >= rules.StaleFileDays {
			b.upsert(newCandidate(e, "stale_large", "长期未动大文件", "review", clampScore(68+minInt(untouchedDays/45, 12)), []string{
				fmt.Sprintf("文件体积较大（超过 %d MB 阈值）", rules.LargeFileMB),
				fmt.Sprintf("已连续 %d 天未修改且 %d 天未访问（创建于 %d 天前）", e.AgeDaysModified, e.AgeDaysAccessed, e.AgeDaysCreated),
			}))
		}
	}
}

// AddEmptyDirs scores a batch of empty directories.
func (b *Builder) AddEmptyDirs(dirs []model.FileEntry) {
	for _, d := range dirs {
		b.AddEmptyDir(d)
	}
}

// AddEmptyDir scores a single empty directory.
func (b *Builder) AddEmptyDir(d model.FileEntry) {
	if d.Protected || d.AgeDaysModified < 1 {
		return
	}
	b.upsert(newCandidate(d, "empty_dir", "空文件夹", "safe", 85, []string{
		fmt.Sprintf("空文件夹，已 %d 天未有内容更新", d.AgeDaysModified),
	}))
}

// AddDuplicates scores duplicate copies from duplicate groups.
func (b *Builder) AddDuplicates(groups []model.DuplicateGroup, entryByPath map[string]model.FileEntry) {
	for _, grp := range groups {
		if len(grp.Files) < 2 {
			continue
		}
		keepPath := grp.Files[0].RelPath
		for _, f := range grp.Files {
			if f.Recommend != "clean" {
				continue
			}
			e, ok := entryByPath[f.Path]
			if !ok {
				continue
			}
			c := newCandidate(e, "duplicate", "重复文件副本", "safe", 90, []string{
				fmt.Sprintf("与「%s」内容完全一致（SHA-256 校验相同）", filepath.Base(keepPath)),
				"保留原文件后，删除此副本可安全释放空间",
			})
			c.RelatedKeepPath = grp.Files[0].Path
			b.upsert(c)
		}
	}
}

// Snapshot builds a sorted, self-contained ScanReport from the builder's current state.
func (b *Builder) Snapshot(meta SnapshotMeta) model.ScanReport {
	candidates := make([]model.JunkCandidate, 0, len(b.candidatesByPath))
	var summary model.ScanSummary
	summary.TotalFiles = meta.TotalFiles
	summary.TotalDirs = meta.TotalDirs
	summary.TotalSize = meta.TotalSize
	summary.ProtectedSkippedCount = meta.ProtectedSkippedCount
	summary.DurationMs = meta.Duration.Milliseconds()
	summary.LargeFileCount = b.largeFileCount
	summary.DuplicateGroupCount = len(meta.DuplicateGroups)
	for _, dg := range meta.DuplicateGroups {
		summary.DuplicateReclaimable += dg.Reclaimable
	}

	for _, c := range b.candidatesByPath {
		candidates = append(candidates, c)
		summary.JunkCount++
		summary.JunkTotalSize += c.Size
		if c.Safety == "safe" {
			summary.SafeJunkCount++
			summary.SafeJunkSize += c.Size
		} else {
			summary.ReviewJunkCount++
			summary.ReviewJunkSize += c.Size
		}
	}

	sort.Slice(candidates, func(i, j int) bool {
		ri, rj := safetyRank(candidates[i].Safety), safetyRank(candidates[j].Safety)
		if ri != rj {
			return ri < rj
		}
		if candidates[i].Size != candidates[j].Size {
			return candidates[i].Size > candidates[j].Size
		}
		if candidates[i].Score != candidates[j].Score {
			return candidates[i].Score > candidates[j].Score
		}
		return candidates[i].Path < candidates[j].Path
	})
	if len(candidates) > 400 {
		candidates = candidates[:400]
	}

	b.trimLargest()
	largestOut := make([]model.FileEntry, len(b.largest))
	copy(largestOut, b.largest)

	folderBreakdown := meta.FolderBreakdown
	if folderBreakdown == nil {
		folderBreakdown = []model.FolderSizeItem{}
	}
	typeBreakdown := meta.TypeBreakdown
	if typeBreakdown == nil {
		typeBreakdown = []model.TypeSizeItem{}
	}
	dupGroups := meta.DuplicateGroups
	if dupGroups == nil {
		dupGroups = []model.DuplicateGroup{}
	}
	errs := meta.Errors
	if errs == nil {
		errs = []string{}
	}

	return model.ScanReport{
		RootPath:        b.rootPath,
		ScannedAt:       b.scannedAt.Format(time.RFC3339),
		Summary:         summary,
		FolderBreakdown: folderBreakdown,
		TypeBreakdown:   typeBreakdown,
		JunkCandidates:  candidates,
		LargestFiles:    largestOut,
		DuplicateGroups: dupGroups,
		Errors:          errs,
	}
}

// BuildReport turns a raw scan result into a scored junk & size report.
func BuildReport(scanRes *scanner.Result, cfg model.AppConfig) model.ScanReport {
	b := NewBuilder(scanRes.RootPath, scanRes.ScannedAt, cfg)
	b.AddEntries(scanRes.Entries)
	b.AddEmptyDirs(scanRes.EmptyDirs)
	if len(scanRes.DuplicateGroups) > 0 {
		entryByPath := make(map[string]model.FileEntry, len(scanRes.Entries))
		for _, e := range scanRes.Entries {
			entryByPath[e.Path] = e
		}
		b.AddDuplicates(scanRes.DuplicateGroups, entryByPath)
	}
	return b.Snapshot(SnapshotMeta{
		TotalFiles:            scanRes.TotalFiles,
		TotalDirs:             scanRes.TotalDirs,
		TotalSize:             scanRes.TotalSize,
		ProtectedSkippedCount: scanRes.ProtectedSkippedCount,
		Duration:              scanRes.Duration,
		FolderBreakdown:       scanRes.FolderBreakdown,
		TypeBreakdown:         scanRes.TypeBreakdown,
		DuplicateGroups:       scanRes.DuplicateGroups,
		Errors:                scanRes.Errors,
	})
}

func newCandidate(e model.FileEntry, category, label, safety string, score int, reasons []string) model.JunkCandidate {
	return model.JunkCandidate{
		Path:            e.Path,
		RelPath:         e.RelPath,
		Name:            e.Name,
		Size:            e.Size,
		IsDir:           e.IsDir,
		Category:        category,
		CategoryLabel:   label,
		Safety:          safety,
		Score:           score,
		Reasons:         reasons,
		CreatedAt:       e.CreatedAt,
		ModifiedAt:      e.ModifiedAt,
		AccessedAt:      e.AccessedAt,
		AgeDaysCreated:  e.AgeDaysCreated,
		AgeDaysModified: e.AgeDaysModified,
		AgeDaysAccessed: e.AgeDaysAccessed,
	}
}

func isScreenshotName(name string) bool {
	lower := strings.ToLower(name)
	prefixes := []string{
		"screenshot",
		"screen shot",
		"screen recording",
		"cleanshot",
		"shottr",
		"截屏",
		"屏幕快照",
		"录屏",
		"微信截图",
		"wxwork",
		"snipaste",
	}
	for _, p := range prefixes {
		if strings.HasPrefix(lower, p) {
			return true
		}
	}
	return false
}

func safetyRank(s string) int {
	switch s {
	case "safe":
		return 0
	case "review":
		return 1
	default:
		return 2
	}
}

func minInt(a, b int) int {
	if a < b {
		return a
	}
	return b
}

func minNonNeg(a, b int) int {
	if a < 0 {
		return b
	}
	if b < 0 {
		return a
	}
	if a < b {
		return a
	}
	return b
}

func clampScore(s int) int {
	if s < 0 {
		return 0
	}
	if s > 99 {
		return 99
	}
	return s
}

func mergeUnique(a, b []string) []string {
	seen := make(map[string]bool, len(a)+len(b))
	out := make([]string, 0, len(a)+len(b))
	for _, s := range a {
		if !seen[s] {
			seen[s] = true
			out = append(out, s)
		}
	}
	for _, s := range b {
		if !seen[s] {
			seen[s] = true
			out = append(out, s)
		}
	}
	return out
}
