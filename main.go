package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"sync"

	"sift/internal/analyzer"
	"sift/internal/cleaner"
	"sift/internal/config"
	"sift/internal/model"
	"sift/internal/organizer"
	"sift/internal/scanner"

	"github.com/egoist/mygo"
)

// ScanProgressEvent streams live directory scan progress to the frontend.
var ScanProgressEvent = mygo.NewEvent[model.ScanProgress]("scanProgress")

// TaskProgressEvent streams live progress for batch Trash / Organize tasks.
var TaskProgressEvent = mygo.NewEvent[model.TaskProgress]("taskProgress")

// FolderDroppedEvent fires when a folder (or file's parent folder) is dropped onto the window.
var FolderDroppedEvent = mygo.NewEvent[string]("folderDropped")

// Sift is the Go backend service bound to the frontend via MyGo.
type Sift struct {
	mu           sync.Mutex
	store        *config.Store
	cleaner      *cleaner.Service
	organizer    *organizer.Service
	activeCancel context.CancelFunc
	taskCancel   context.CancelFunc
}

func newSiftService() *Sift {
	dataDir, err := mygo.App.Path(mygo.PathUserData)
	if err != nil || dataDir == "" {
		if cfgDir, cerr := os.UserConfigDir(); cerr == nil && cfgDir != "" {
			dataDir = filepath.Join(cfgDir, "Sift")
		} else {
			home, _ := os.UserHomeDir()
			dataDir = filepath.Join(home, "Library", "Application Support", "Sift")
		}
	}
	return &Sift{
		store:     config.NewStore(dataDir),
		cleaner:   cleaner.New(mygo.Shell.TrashItem),
		organizer: organizer.New(dataDir),
	}
}

// GetQuickFolders returns common macOS folders (Downloads, Desktop, Documents, Pictures).
func (d *Sift) GetQuickFolders() []model.QuickFolder {
	specs := []struct {
		id    string
		label string
		name  mygo.PathName
	}{
		{id: "downloads", label: "Downloads", name: mygo.PathDownloads},
		{id: "desktop", label: "Desktop", name: mygo.PathDesktop},
		{id: "documents", label: "Documents", name: mygo.PathDocuments},
		{id: "pictures", label: "Pictures", name: mygo.PathPictures},
	}

	out := make([]model.QuickFolder, 0, len(specs))
	for _, sp := range specs {
		p, err := mygo.App.Path(sp.name)
		if err != nil || p == "" {
			continue
		}
		_, statErr := os.Stat(p)
		out = append(out, model.QuickFolder{
			ID:     sp.id,
			Label:  sp.label,
			Path:   p,
			Exists: statErr == nil,
		})
	}
	return out
}

// PickFolder opens a native macOS folder chooser sheet and returns the selected path.
func (d *Sift) PickFolder(ctx context.Context, prompt model.DialogPrompt) (string, error) {
	title := prompt.Title
	if title == "" {
		title = "Choose a folder to inspect"
	}
	message := prompt.Message
	if message == "" {
		message = "Sift performs a read-only scan and never permanently deletes files."
	}
	btn := prompt.ButtonLabel
	if btn == "" {
		btn = "Inspect"
	}

	paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{
		Parent:      mygo.CallerWindow(ctx),
		Title:       title,
		Message:     message,
		ButtonLabel: btn,
		Directory:   true,
	})
	if err != nil {
		return "", err
	}
	if len(paths) == 0 {
		return "", nil
	}
	return paths[0], nil
}

// PickWhitelistPath opens a native picker to add a protected folder to the whitelist.
func (d *Sift) PickWhitelistPath(ctx context.Context, prompt model.DialogPrompt) (model.AppConfig, error) {
	title := prompt.Title
	if title == "" {
		title = "Protect folder in whitelist"
	}
	btn := prompt.ButtonLabel
	if btn == "" {
		btn = "Protect"
	}

	paths, err := mygo.Dialog.Open(mygo.OpenDialogOptions{
		Parent:      mygo.CallerWindow(ctx),
		Title:       title,
		ButtonLabel: btn,
		Directory:   true,
	})
	if err != nil {
		return d.store.Get(), err
	}
	if len(paths) == 0 {
		return d.store.Get(), nil
	}
	return d.store.AddWhitelist(paths[0])
}

// ScanFolder scans a folder, computes sizes/timestamps/duplicates, and scores junk candidates.
func (d *Sift) ScanFolder(ctx context.Context, req model.ScanRequest) (model.ScanReport, error) {
	if req.Path == "" {
		return model.ScanReport{}, fmt.Errorf("folder path is required")
	}

	d.mu.Lock()
	if d.activeCancel != nil {
		d.activeCancel()
	}
	scanCtx, cancel := context.WithCancel(ctx)
	d.activeCancel = cancel
	d.mu.Unlock()
	defer func() {
		cancel()
		d.mu.Lock()
		d.activeCancel = nil
		d.mu.Unlock()
	}()

	win := mygo.CallerWindow(ctx)
	cfg := d.store.Get()

	scanRes, err := scanner.Scan(scanCtx, req.Path, cfg, func(p model.ScanProgress) {
		if win != nil {
			_ = ScanProgressEvent.Emit(win, p)
		}
	})
	if err != nil {
		return model.ScanReport{}, err
	}

	_, _ = d.store.AddRecentFolder(req.Path)
	return analyzer.BuildReport(scanRes, cfg), nil
}

// ScanSystemCaches safely inspects user-level macOS app caches, logs, and developer build caches.
func (d *Sift) ScanSystemCaches(ctx context.Context) (model.ScanReport, error) {
	d.mu.Lock()
	if d.activeCancel != nil {
		d.activeCancel()
	}
	scanCtx, cancel := context.WithCancel(ctx)
	d.activeCancel = cancel
	d.mu.Unlock()
	defer func() {
		cancel()
		d.mu.Lock()
		d.activeCancel = nil
		d.mu.Unlock()
	}()

	win := mygo.CallerWindow(ctx)
	cfg := d.store.Get()

	return scanner.ScanSystemCaches(scanCtx, cfg, func(p model.ScanProgress) {
		if win != nil {
			_ = ScanProgressEvent.Emit(win, p)
		}
	})
}

// CancelScan cancels any currently running folder scan.
func (d *Sift) CancelScan() {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.activeCancel != nil {
		d.activeCancel()
		d.activeCancel = nil
	}
}

// PreviewCleanup validates paths against whitelist/system guardrails and sums reclaimable bytes.
func (d *Sift) PreviewCleanup(paths []string) model.CleanupPreview {
	return d.cleaner.Preview(paths, d.store.Get())
}

// MoveToTrash safely moves selected paths to the macOS Trash with live progress & cancellation.
func (d *Sift) MoveToTrash(ctx context.Context, paths []string) (model.TrashBatchResult, error) {
	d.mu.Lock()
	if d.taskCancel != nil {
		d.taskCancel()
	}
	taskCtx, cancel := context.WithCancel(ctx)
	d.taskCancel = cancel
	d.mu.Unlock()
	defer func() {
		cancel()
		d.mu.Lock()
		d.taskCancel = nil
		d.mu.Unlock()
	}()

	win := mygo.CallerWindow(ctx)
	return d.cleaner.MoveToTrashContext(taskCtx, paths, d.store.Get(), func(done, total int, current string) {
		if win != nil {
			_ = TaskProgressEvent.Emit(win, model.TaskProgress{
				Kind:    "trash",
				Done:    done,
				Total:   total,
				Current: current,
			})
		}
	})
}

// CancelTask cancels an active Trash or Organize batch operation.
func (d *Sift) CancelTask() {
	d.mu.Lock()
	defer d.mu.Unlock()
	if d.taskCancel != nil {
		d.taskCancel()
		d.taskCancel = nil
	}
}

// GenerateOrganizePlan creates a dry-run preview for organizing top-level files in a folder.
func (d *Sift) GenerateOrganizePlan(req model.OrganizeRequest) (model.OrganizePlan, error) {
	return d.organizer.GeneratePlan(req, d.store.Get())
}

// ApplyOrganizePlan executes a previewed organization plan (respecting per-file exclusions).
func (d *Sift) ApplyOrganizePlan(ctx context.Context, req model.OrganizeApplyRequest) (model.OrganizeApplyResult, error) {
	d.mu.Lock()
	if d.taskCancel != nil {
		d.taskCancel()
	}
	taskCtx, cancel := context.WithCancel(ctx)
	d.taskCancel = cancel
	d.mu.Unlock()
	defer func() {
		cancel()
		d.mu.Lock()
		d.taskCancel = nil
		d.mu.Unlock()
	}()

	win := mygo.CallerWindow(ctx)
	return d.organizer.ApplyPlanContext(taskCtx, req.PlanID, req.ExcludedPaths, d.store.Get(), func(done, total int, current string) {
		if win != nil {
			_ = TaskProgressEvent.Emit(win, model.TaskProgress{
				Kind:    "organize",
				Done:    done,
				Total:   total,
				Current: current,
			})
		}
	})
}

// GetUndoStatus returns whether the latest organization batch can be undone.
func (d *Sift) GetUndoStatus() model.UndoStatus {
	return d.organizer.UndoStatus()
}

// UndoLastOrganize restores files moved by the latest organization batch.
func (d *Sift) UndoLastOrganize() (model.OrganizeApplyResult, error) {
	return d.organizer.UndoLast()
}

// GetConfig returns the current whitelist, rules, language, and theme.
func (d *Sift) GetConfig() model.AppConfig {
	return d.store.Get()
}

// SaveConfig persists updated whitelist, rules, language, and theme.
func (d *Sift) SaveConfig(cfg model.AppConfig) (model.AppConfig, error) {
	return d.store.Save(cfg)
}

// ResetRules restores default analysis rule thresholds while keeping whitelist & language/theme.
func (d *Sift) ResetRules() (model.AppConfig, error) {
	cfg := d.store.Get()
	cfg.Rules = config.DefaultConfig().Rules
	return d.store.Save(cfg)
}

// AddWhitelist protects a path from being flagged or modified.
func (d *Sift) AddWhitelist(path string) (model.AppConfig, error) {
	return d.store.AddWhitelist(path)
}

// RemoveWhitelist removes a path from user whitelist protection.
func (d *Sift) RemoveWhitelist(path string) (model.AppConfig, error) {
	return d.store.RemoveWhitelist(path)
}

// RevealInFinder reveals the given file or folder in macOS Finder.
func (d *Sift) RevealInFinder(path string) {
	if path != "" {
		mygo.Shell.ShowItemInFolder(path)
	}
}

// QuickLook opens macOS Quick Look preview for the given file.
func (d *Sift) QuickLook(path string) error {
	if path == "" {
		return nil
	}
	return mygo.Shell.PreviewItem(path)
}

func main() {
	svc := newSiftService()
	mygo.Bind(svc)

	mygo.App.WhenReady(func() {
		win := mygo.NewWindow(mygo.WindowOptions{
			Title:                "Sift",
			Width:                400,
			Height:               680,
			MinWidth:             400,
			MinHeight:            580,
			UseContentSize:       true,
			BackgroundColor:      "light-dark(#f8f8fa, #1e1e1f)",
			TitleBarStyle:        mygo.TitleBarHiddenInset,
			TrafficLightPosition: &mygo.Point{X: 16, Y: 18},
			HideWindowButtons:    runtime.GOOS != "darwin",
			StateKey:             "sift-compact-v3",
			URL:                  "/",
		})

		win.OnFileDrop(func(e *mygo.FileDropEvent) {
			if len(e.Paths) == 0 {
				return
			}
			p := e.Paths[0]
			if info, err := os.Stat(p); err == nil {
				if !info.IsDir() {
					p = filepath.Dir(p)
				}
				_ = FolderDroppedEvent.Emit(win, p)
			}
		})
	})

	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
