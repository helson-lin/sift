package organizer

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"time"

	"sift/internal/config"
	"sift/internal/model"
	"sift/internal/scanner"
)

// ProgressFn receives live progress updates during folder organization.
type ProgressFn func(done, total int, current string)

var (
	knownCategoryFolders = scanner.AllKnownCategoryFolders()
	yearMonthFolderRe    = regexp.MustCompile(`^\d{4}-\d{2}$`)
)

type undoMove struct {
	From string `json:"from"`
	To   string `json:"to"`
}

type undoBatch struct {
	BatchID     string     `json:"batchId"`
	RootPath    string     `json:"rootPath"`
	CreatedAt   string     `json:"createdAt"`
	Moves       []undoMove `json:"moves"`
	CreatedDirs []string   `json:"createdDirs"`
}

// Service generates dry-run organization plans, executes them, and supports undo.
type Service struct {
	mu          sync.Mutex
	historyPath string
	plans       map[string]model.OrganizePlan
	history     []undoBatch
}

// New creates an organizer Service storing undo history in dataDir.
func New(dataDir string) *Service {
	s := &Service{
		historyPath: filepath.Join(dataDir, "organize_history.json"),
		plans:       make(map[string]model.OrganizePlan),
		history:     make([]undoBatch, 0),
	}
	_ = s.loadHistory()
	return s
}

// GeneratePlan inspects top-level items of req.RootPath and builds a dry-run move plan.
func (s *Service) GeneratePlan(req model.OrganizeRequest, cfg model.AppConfig) (model.OrganizePlan, error) {
	root, err := filepath.Abs(filepath.Clean(req.RootPath))
	if err != nil {
		return model.OrganizePlan{}, fmt.Errorf("invalid folder path: %w", err)
	}
	info, err := os.Stat(root)
	if err != nil || !info.IsDir() {
		return model.OrganizePlan{}, fmt.Errorf("cannot read folder: %s", root)
	}

	strategy := req.Strategy
	if strategy != "by_type" && strategy != "by_date" && strategy != "hybrid" {
		strategy = "by_type"
	}

	entries, err := os.ReadDir(root)
	if err != nil {
		return model.OrganizePlan{}, fmt.Errorf("failed to list folder: %w", err)
	}

	now := time.Now()
	actions := make([]model.OrganizeAction, 0, len(entries))
	reservedTargets := make(map[string]bool)
	groupStats := make(map[string]*model.OrganizeGroupSummary)
	var totalSize int64
	var skipped int

	for _, de := range entries {
		name := de.Name()
		fullPath := filepath.Join(root, name)

		// Skip symlinks
		if de.Type()&os.ModeSymlink != 0 {
			skipped++
			continue
		}

		// Skip hidden files unless explicitly requested
		if strings.HasPrefix(name, ".") && !req.IncludeHidden {
			skipped++
			continue
		}

		// Skip protected / whitelisted paths
		if protected, _ := config.IsPathProtected(fullPath, cfg.Whitelist); protected {
			skipped++
			continue
		}

		isBundle := de.IsDir() && scanner.IsMacBundle(name)

		// Skip existing organization destination folders and regular directories (unless enabled)
		if de.IsDir() && !isBundle {
			if knownCategoryFolders[name] || yearMonthFolderRe.MatchString(name) {
				skipped++
				continue
			}
			if !req.OrganizeDirs {
				skipped++
				continue
			}
		}

		fi, err := de.Info()
		if err != nil {
			skipped++
			continue
		}

		size := fi.Size()
		if de.IsDir() {
			size = dirSizeQuick(fullPath)
		}
		modTime := fi.ModTime()

		effectiveLang := req.Language
		if effectiveLang == "" || effectiveLang == "system" {
			effectiveLang = cfg.Language
		}
		targetFolder, categoryLabel := pickDestination(name, de.IsDir(), isBundle, modTime, now, strategy, effectiveLang)
		destDir := filepath.Join(root, targetFolder)
		targetPath, renamed := resolveTargetPath(destDir, name, reservedTargets)
		reservedTargets[targetPath] = true

		relTarget, _ := filepath.Rel(root, targetPath)
		actions = append(actions, model.OrganizeAction{
			SourcePath:     fullPath,
			SourceName:     name,
			TargetPath:     targetPath,
			TargetRelPath:  relTarget,
			TargetFolder:   targetFolder,
			Category:       categoryLabel,
			Size:           size,
			ModifiedAt:     modTime.Format(time.RFC3339),
			ConflictRename: renamed,
		})

		totalSize += size
		gs, ok := groupStats[targetFolder]
		if !ok {
			gs = &model.OrganizeGroupSummary{FolderName: targetFolder}
			groupStats[targetFolder] = gs
		}
		gs.FileCount++
		gs.TotalSize += size
	}

	sort.Slice(actions, func(i, j int) bool {
		if actions[i].TargetFolder != actions[j].TargetFolder {
			return actions[i].TargetFolder < actions[j].TargetFolder
		}
		return actions[i].SourceName < actions[j].SourceName
	})

	groups := make([]model.OrganizeGroupSummary, 0, len(groupStats))
	for _, g := range groupStats {
		groups = append(groups, *g)
	}
	sort.Slice(groups, func(i, j int) bool {
		if groups[i].FileCount != groups[j].FileCount {
			return groups[i].FileCount > groups[j].FileCount
		}
		return groups[i].FolderName < groups[j].FolderName
	})

	planID := randomID()
	plan := model.OrganizePlan{
		PlanID:       planID,
		RootPath:     root,
		Strategy:     strategy,
		TotalFiles:   len(actions),
		TotalSize:    totalSize,
		SkippedCount: skipped,
		Groups:       groups,
		Actions:      actions,
	}

	s.mu.Lock()
	// Keep only recent plans in memory
	if len(s.plans) > 10 {
		s.plans = make(map[string]model.OrganizePlan)
	}
	s.plans[planID] = plan
	s.mu.Unlock()

	return plan, nil
}

// ApplyPlan executes a previously generated dry-run plan and saves an undo record.
func (s *Service) ApplyPlan(planID string, cfg model.AppConfig) (model.OrganizeApplyResult, error) {
	return s.ApplyPlanContext(context.Background(), planID, nil, cfg, nil)
}

// ApplyPlanContext executes a dry-run plan with optional excluded paths, cancellation, and progress.
func (s *Service) ApplyPlanContext(ctx context.Context, planID string, excludedPaths []string, cfg model.AppConfig, onProgress ProgressFn) (model.OrganizeApplyResult, error) {
	s.mu.Lock()
	plan, ok := s.plans[planID]
	s.mu.Unlock()
	if !ok {
		return model.OrganizeApplyResult{}, fmt.Errorf("organize plan expired; please regenerate preview")
	}

	excluded := make(map[string]bool, len(excludedPaths))
	for _, ep := range excludedPaths {
		if ep != "" {
			excluded[filepath.Clean(ep)] = true
		}
	}

	activeActions := make([]model.OrganizeAction, 0, len(plan.Actions))
	for _, act := range plan.Actions {
		if !excluded[filepath.Clean(act.SourcePath)] {
			activeActions = append(activeActions, act)
		}
	}

	batch := undoBatch{
		BatchID:     randomID(),
		RootPath:    plan.RootPath,
		CreatedAt:   time.Now().Format(time.RFC3339),
		Moves:       make([]undoMove, 0, len(activeActions)),
		CreatedDirs: make([]string, 0),
	}
	createdDirSet := make(map[string]bool)
	result := model.OrganizeApplyResult{
		BatchID: batch.BatchID,
		Errors:  make([]string, 0),
	}

	total := len(activeActions)
	for idx, act := range activeActions {
		select {
		case <-ctx.Done():
			if len(batch.Moves) > 0 {
				s.recordUndoBatch(planID, batch)
			}
			return result, ctx.Err()
		default:
		}

		if onProgress != nil {
			onProgress(idx, total, act.SourceName)
		}

		if protected, note := config.IsPathProtected(act.SourcePath, cfg.Whitelist); protected {
			result.FailedCount++
			result.Errors = append(result.Errors, fmt.Sprintf("Skipped %s: %s", act.SourceName, note))
			continue
		}

		destDir := filepath.Dir(act.TargetPath)
		if _, err := os.Stat(destDir); os.IsNotExist(err) {
			if err := os.MkdirAll(destDir, 0o755); err != nil {
				result.FailedCount++
				result.Errors = append(result.Errors, fmt.Sprintf("Create dir failed %s: %v", destDir, err))
				continue
			}
			recordCreatedDirs(plan.RootPath, destDir, createdDirSet, &batch.CreatedDirs)
		}

		finalTarget := act.TargetPath
		if _, err := os.Stat(finalTarget); err == nil {
			finalTarget, _ = resolveTargetPath(destDir, filepath.Base(act.TargetPath), map[string]bool{})
		}

		if err := os.Rename(act.SourcePath, finalTarget); err != nil {
			result.FailedCount++
			result.Errors = append(result.Errors, fmt.Sprintf("Move failed %s: %v", act.SourceName, err))
			continue
		}

		result.MovedCount++
		batch.Moves = append(batch.Moves, undoMove{From: act.SourcePath, To: finalTarget})
	}

	if onProgress != nil {
		onProgress(total, total, "")
	}

	if len(batch.Moves) > 0 {
		s.recordUndoBatch(planID, batch)
	}

	return result, nil
}

func (s *Service) recordUndoBatch(planID string, batch undoBatch) {
	s.mu.Lock()
	delete(s.plans, planID)
	s.history = append(s.history, batch)
	if len(s.history) > 20 {
		s.history = s.history[len(s.history)-20:]
	}
	_ = s.saveHistoryLocked()
	s.mu.Unlock()
}

// UndoStatus returns metadata for the most recent undoable organize batch.
func (s *Service) UndoStatus() model.UndoStatus {
	s.mu.Lock()
	defer s.mu.Unlock()
	if len(s.history) == 0 {
		return model.UndoStatus{CanUndo: false}
	}
	last := s.history[len(s.history)-1]
	return model.UndoStatus{
		CanUndo:     true,
		LastBatchID: last.BatchID,
		RootPath:    last.RootPath,
		MovedCount:  len(last.Moves),
		CreatedAt:   last.CreatedAt,
	}
}

// UndoLast reverses the most recent folder organization batch.
func (s *Service) UndoLast() (model.OrganizeApplyResult, error) {
	s.mu.Lock()
	if len(s.history) == 0 {
		s.mu.Unlock()
		return model.OrganizeApplyResult{}, fmt.Errorf("no organization history to undo")
	}
	last := s.history[len(s.history)-1]
	s.mu.Unlock()

	res := model.OrganizeApplyResult{
		BatchID: last.BatchID,
		Errors:  make([]string, 0),
	}

	for i := len(last.Moves) - 1; i >= 0; i-- {
		mv := last.Moves[i]
		if _, err := os.Lstat(mv.To); err != nil {
			res.FailedCount++
			res.Errors = append(res.Errors, fmt.Sprintf("moved file not found: %s", filepath.Base(mv.To)))
			continue
		}
		if err := os.MkdirAll(filepath.Dir(mv.From), 0o755); err != nil {
			res.FailedCount++
			res.Errors = append(res.Errors, fmt.Sprintf("failed to restore directory %s: %v", mv.From, err))
			continue
		}
		if err := os.Rename(mv.To, mv.From); err != nil {
			res.FailedCount++
			res.Errors = append(res.Errors, fmt.Sprintf("failed to undo move %s: %v", filepath.Base(mv.To), err))
			continue
		}
		res.MovedCount++
	}

	cleanupEmptyDirs(last.CreatedDirs)

	s.mu.Lock()
	if len(s.history) > 0 && s.history[len(s.history)-1].BatchID == last.BatchID {
		s.history = s.history[:len(s.history)-1]
		_ = s.saveHistoryLocked()
	}
	s.mu.Unlock()

	return res, nil
}

// IsSystemOrOrganizedFolder reports whether name is a Sift destination category or YYYY-MM folder.
func IsSystemOrOrganizedFolder(name string) bool {
	return knownCategoryFolders[name] || yearMonthFolderRe.MatchString(name)
}

func (s *Service) inspectSingleItem(rootPath, sourcePath string, req model.OrganizeRequest, cfg model.AppConfig) (cleanRoot, cleanSource, targetPath, targetRel string, eligible bool) {
	cleanRoot, err := filepath.Abs(filepath.Clean(rootPath))
	if err != nil {
		return "", "", "", "", false
	}
	cleanSource, err = filepath.Abs(filepath.Clean(sourcePath))
	if err != nil {
		return "", "", "", "", false
	}
	if filepath.Dir(cleanSource) != cleanRoot {
		return "", "", "", "", false
	}
	if protected, _ := config.IsPathProtected(cleanRoot, cfg.Whitelist); protected {
		return "", "", "", "", false
	}
	if protected, _ := config.IsPathProtected(cleanSource, cfg.Whitelist); protected {
		return "", "", "", "", false
	}

	fi, err := os.Lstat(cleanSource)
	if err != nil || fi.Mode()&os.ModeSymlink != 0 {
		return "", "", "", "", false
	}

	name := filepath.Base(cleanSource)
	if strings.HasPrefix(name, ".") && !req.IncludeHidden {
		return "", "", "", "", false
	}

	isDir := fi.IsDir()
	isBundle := isDir && scanner.IsMacBundle(name)
	if isDir && !isBundle {
		if IsSystemOrOrganizedFolder(name) || !req.OrganizeDirs {
			return "", "", "", "", false
		}
	}

	strategy := req.Strategy
	if strategy != "by_type" && strategy != "by_date" && strategy != "hybrid" {
		strategy = "by_type"
	}

	effectiveLang := req.Language
	if effectiveLang == "" || effectiveLang == "system" {
		effectiveLang = cfg.Language
	}

	targetFolder, _ := pickDestination(name, isDir, isBundle, fi.ModTime(), time.Now(), strategy, effectiveLang)
	destDir := filepath.Join(cleanRoot, targetFolder)
	targetPath, _ = resolveTargetPath(destDir, name, map[string]bool{})
	rel, _ := filepath.Rel(cleanRoot, targetPath)
	return cleanRoot, cleanSource, targetPath, filepath.ToSlash(rel), true
}

// CheckSingleItemEligible checks whether a top-level item should be organized and returns its target relative path.
func (s *Service) CheckSingleItemEligible(rootPath, sourcePath string, req model.OrganizeRequest, cfg model.AppConfig) (string, bool) {
	_, _, _, targetRel, eligible := s.inspectSingleItem(rootPath, sourcePath, req, cfg)
	return targetRel, eligible
}

// OrganizeSingleItem safely moves one eligible top-level item into its category/date folder without altering organize_history.json.
func (s *Service) OrganizeSingleItem(rootPath, sourcePath string, req model.OrganizeRequest, cfg model.AppConfig) (model.WatchActivityEntry, bool, error) {
	cleanRoot, cleanSource, targetPath, targetRel, eligible := s.inspectSingleItem(rootPath, sourcePath, req, cfg)
	if !eligible {
		return model.WatchActivityEntry{}, false, nil
	}

	destDir := filepath.Dir(targetPath)
	createdDirSet := make(map[string]bool)
	var createdDirs []string
	if _, err := os.Stat(destDir); os.IsNotExist(err) {
		if err := os.MkdirAll(destDir, 0o755); err != nil {
			return model.WatchActivityEntry{}, false, fmt.Errorf("create dir failed %s: %w", destDir, err)
		}
		recordCreatedDirs(cleanRoot, destDir, createdDirSet, &createdDirs)
	}

	finalTarget := targetPath
	if _, err := os.Lstat(finalTarget); err == nil {
		finalTarget, _ = resolveTargetPath(destDir, filepath.Base(cleanSource), map[string]bool{})
	}
	if err := os.Rename(cleanSource, finalTarget); err != nil {
		cleanupEmptyDirs(createdDirs)
		return model.WatchActivityEntry{}, false, fmt.Errorf("move failed %s: %w", filepath.Base(cleanSource), err)
	}

	if rel, err := filepath.Rel(cleanRoot, finalTarget); err == nil {
		targetRel = filepath.ToSlash(rel)
	}

	return model.WatchActivityEntry{
		ID:          randomID(),
		RootPath:    cleanRoot,
		Mode:        "auto",
		SourcePath:  cleanSource,
		SourceName:  filepath.Base(cleanSource),
		TargetPath:  finalTarget,
		TargetRel:   targetRel,
		CreatedDirs: createdDirs,
		Timestamp:   time.Now().Format(time.RFC3339),
	}, true, nil
}

// UndoSingleMove restores one automatically organized item without overwriting any file at the original path.
func (s *Service) UndoSingleMove(entry model.WatchActivityEntry) error {
	if _, err := os.Lstat(entry.TargetPath); err != nil {
		return fmt.Errorf("moved file not found: %s", filepath.Base(entry.TargetPath))
	}
	restoreDir := filepath.Dir(entry.SourcePath)
	if err := os.MkdirAll(restoreDir, 0o755); err != nil {
		return fmt.Errorf("failed to restore directory %s: %w", restoreDir, err)
	}
	restorePath := entry.SourcePath
	if _, err := os.Lstat(restorePath); err == nil {
		restorePath, _ = resolveTargetPath(restoreDir, filepath.Base(entry.SourcePath), map[string]bool{})
	}
	if err := os.Rename(entry.TargetPath, restorePath); err != nil {
		return fmt.Errorf("failed to undo move %s: %w", filepath.Base(entry.TargetPath), err)
	}
	cleanupEmptyDirs(entry.CreatedDirs)
	return nil
}

func cleanupEmptyDirs(dirs []string) {
	if len(dirs) == 0 {
		return
	}
	sorted := append([]string{}, dirs...)
	sort.Slice(sorted, func(i, j int) bool {
		return len(sorted[i]) > len(sorted[j])
	})
	for _, dir := range sorted {
		entries, err := os.ReadDir(dir)
		if err == nil && len(entries) == 0 {
			_ = os.Remove(dir)
		}
	}
}

func pickDestination(name string, isDir, isBundle bool, modTime, now time.Time, strategy, lang string) (string, string) {
	if isDir && !isBundle {
		if strategy == "by_date" {
			ym := modTime.Format("2006-01")
			return ym, ym
		}
		folder := scanner.LocalizedFolderName("folders", lang)
		return folder, folder
	}

	tg := scanner.ClassifyTypeGroup(name, isBundle)
	folderName := scanner.LocalizedFolderName(tg.Key, lang)
	switch strategy {
	case "by_date":
		ym := modTime.Format("2006-01")
		return ym, ym
	case "hybrid":
		if now.Sub(modTime).Hours()/24 >= 90 {
			return filepath.Join(folderName, modTime.Format("2006")), folderName
		}
		return folderName, folderName
	default:
		return folderName, folderName
	}
}

func resolveTargetPath(destDir, name string, reserved map[string]bool) (string, bool) {
	candidate := filepath.Join(destDir, name)
	if !pathOccupied(candidate, reserved) {
		return candidate, false
	}

	ext := filepath.Ext(name)
	base := strings.TrimSuffix(name, ext)
	for i := 1; i < 1000; i++ {
		alt := filepath.Join(destDir, fmt.Sprintf("%s (%d)%s", base, i, ext))
		if !pathOccupied(alt, reserved) {
			return alt, true
		}
	}
	return filepath.Join(destDir, fmt.Sprintf("%s-%d%s", base, time.Now().UnixNano(), ext)), true
}

func pathOccupied(path string, reserved map[string]bool) bool {
	if reserved[path] {
		return true
	}
	_, err := os.Lstat(path)
	return err == nil
}

func recordCreatedDirs(root, destDir string, seen map[string]bool, out *[]string) {
	curr := filepath.Clean(destDir)
	cleanRoot := filepath.Clean(root)
	for curr != cleanRoot && strings.HasPrefix(curr, cleanRoot+string(filepath.Separator)) {
		if !seen[curr] {
			seen[curr] = true
			*out = append(*out, curr)
		}
		curr = filepath.Dir(curr)
	}
}

func dirSizeQuick(path string) int64 {
	var total int64
	_ = filepath.WalkDir(path, func(p string, d os.DirEntry, err error) error {
		if err != nil || d.IsDir() || d.Type()&os.ModeSymlink != 0 {
			return nil
		}
		if fi, err := d.Info(); err == nil {
			total += fi.Size()
		}
		return nil
	})
	return total
}

func randomID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func (s *Service) loadHistory() error {
	data, err := os.ReadFile(s.historyPath)
	if err != nil {
		return err
	}
	var batches []undoBatch
	if err := json.Unmarshal(data, &batches); err != nil {
		return err
	}
	s.history = batches
	return nil
}

func (s *Service) saveHistoryLocked() error {
	if err := os.MkdirAll(filepath.Dir(s.historyPath), 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(s.history, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(s.historyPath, data, 0o644)
}
