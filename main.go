package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"sift/internal/analyzer"
	"sift/internal/cleaner"
	"sift/internal/config"
	"sift/internal/model"
	"sift/internal/organizer"
	"sift/internal/scanner"
	"sift/internal/watcher"

	"github.com/egoist/mygo"
)

// ScanProgressEvent streams live directory scan progress to the frontend.
var ScanProgressEvent = mygo.NewEvent[model.ScanProgress]("scanProgress")

// ScanPartialEvent streams progressive partial scan reports to the frontend during a scan.
var ScanPartialEvent = mygo.NewEvent[model.ScanReport]("scanPartial")

// TaskProgressEvent streams live progress for batch Trash / Organize tasks.
var TaskProgressEvent = mygo.NewEvent[model.TaskProgress]("taskProgress")

// FolderDroppedEvent fires when a folder (or file's parent folder) is dropped onto the window.
var FolderDroppedEvent = mygo.NewEvent[string]("folderDropped")

// WatchStatusEvent streams background folder watcher status snapshots to the frontend.
var WatchStatusEvent = mygo.NewEvent[model.WatchStatusSnapshot]("watchStatus")

// WatchActivityEvent notifies the frontend when a watcher moves or flags a file.
var WatchActivityEvent = mygo.NewEvent[model.WatchActivityEntry]("watchActivity")

// WatchOpenFolderEvent asks the frontend to open a watched folder after clicking its notification.
var WatchOpenFolderEvent = mygo.NewEvent[string]("watchOpenFolder")

// Sift is the Go backend service bound to the frontend via MyGo.
type Sift struct {
	mu           sync.Mutex
	store        *config.Store
	cleaner      *cleaner.Service
	organizer    *organizer.Service
	watcher      *watcher.Manager
	tray         *trayController
	mainWin      *mygo.Window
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
	svc := &Sift{
		store:     config.NewStore(dataDir),
		cleaner:   cleaner.New(mygo.Shell.TrashItem),
		organizer: organizer.New(dataDir),
	}
	svc.watcher = watcher.NewManager(watcher.Options{
		DataDir:           dataDir,
		GetConfig:         svc.store.Get,
		Organizer:         svc.organizer,
		WatchFactory:      mygoWatchFactory,
		OpenAtLogin:       mygo.App.OpenAtLogin,
		EffectiveLanguage: resolveEffectiveLanguage,
		OnStatusChange: func(snap model.WatchStatusSnapshot) {
			if tray := svc.currentTray(); tray != nil {
				tray.refresh(snap)
			}
			if w := svc.currentWindow(); w != nil {
				_ = WatchStatusEvent.Emit(w, snap)
			}
		},
		OnActivity: func(entry model.WatchActivityEntry) {
			if w := svc.currentWindow(); w != nil {
				_ = WatchActivityEvent.Emit(w, entry)
			}
			if tray := svc.currentTray(); tray != nil {
				tray.sendNotification(entry, svc.store.Get())
			}
		},
	})
	return svc
}

func (d *Sift) setMainWindow(w *mygo.Window) {
	d.mu.Lock()
	d.mainWin = w
	d.mu.Unlock()
}

func (d *Sift) currentWindow() *mygo.Window {
	d.mu.Lock()
	w := d.mainWin
	d.mu.Unlock()
	return w
}

func (d *Sift) setTray(t *trayController) {
	d.mu.Lock()
	d.tray = t
	d.mu.Unlock()
}

func (d *Sift) currentTray() *trayController {
	d.mu.Lock()
	t := d.tray
	d.mu.Unlock()
	return t
}

func (d *Sift) showMainWindow() {
	if runtime.GOOS == "darwin" {
		mygo.App.Dock.Show()
	}
	if w := d.currentWindow(); w != nil {
		w.Show()
		w.Restore()
		w.Focus()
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

// GetDisks returns mounted fixed/external disk volumes with live space usage.
func (d *Sift) GetDisks() []model.DiskVolume {
	return scanner.ListDisks()
}

// GetHomeDir returns the current user's cleaned home directory path.
func (d *Sift) GetHomeDir() string {
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		return ""
	}
	return filepath.Clean(home)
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

func (d *Sift) beginScan(ctx context.Context) (context.Context, func()) {
	d.mu.Lock()
	if d.activeCancel != nil {
		d.activeCancel()
	}
	scanCtx, cancel := context.WithCancel(ctx)
	d.activeCancel = cancel
	d.mu.Unlock()
	return scanCtx, func() {
		cancel()
		d.mu.Lock()
		d.activeCancel = nil
		d.mu.Unlock()
	}
}

// ScanFolder scans a folder, computes sizes/timestamps/duplicates, and scores junk candidates.
func (d *Sift) ScanFolder(ctx context.Context, req model.ScanRequest) (model.ScanReport, error) {
	if req.Path == "" {
		return model.ScanReport{}, fmt.Errorf("folder path is required")
	}

	scanCtx, finish := d.beginScan(ctx)
	defer finish()

	win := mygo.CallerWindow(ctx)
	cfg := d.store.Get()

	cleanRoot, absErr := filepath.Abs(filepath.Clean(req.Path))
	if absErr != nil {
		cleanRoot = req.Path
	}
	start := time.Now()
	live := analyzer.NewBuilder(cleanRoot, start, cfg)
	var liveMu sync.Mutex
	var lastPartialNano atomic.Int64
	var dirty atomic.Bool

	emitPartial := func(p model.ScanProgress, force bool) {
		if win == nil || scanCtx.Err() != nil {
			return
		}
		if !force && !dirty.Load() {
			return
		}
		nowNano := time.Now().UnixNano()
		if !force {
			prev := lastPartialNano.Load()
			if prev != 0 && nowNano-prev < int64(400*time.Millisecond) {
				return
			}
			if prev == 0 && nowNano-start.UnixNano() < int64(150*time.Millisecond) {
				return
			}
			if !lastPartialNano.CompareAndSwap(prev, nowNano) {
				return
			}
		} else {
			lastPartialNano.Store(nowNano)
		}
		dirty.Store(false)
		liveMu.Lock()
		snap := live.Snapshot(analyzer.SnapshotMeta{
			TotalFiles: p.ScannedFiles,
			TotalDirs:  p.ScannedDirs,
			TotalSize:  p.TotalBytes,
			Duration:   time.Since(start),
		})
		liveMu.Unlock()
		if len(snap.JunkCandidates) > 0 || len(snap.LargestFiles) > 0 || force {
			_ = ScanPartialEvent.Emit(win, snap)
		}
	}

	scanRes, err := scanner.ScanStream(scanCtx, req.Path, cfg, func(p model.ScanProgress) {
		if win != nil {
			_ = ScanProgressEvent.Emit(win, p)
		}
		emitPartial(p, p.Stage == "hashing")
	}, func(entries []model.FileEntry, emptyDirs []model.FileEntry) {
		liveMu.Lock()
		live.AddEntries(entries)
		live.AddEmptyDirs(emptyDirs)
		liveMu.Unlock()
		dirty.Store(true)
	})
	if err != nil {
		return model.ScanReport{}, err
	}

	if protected, _ := config.IsPathProtected(cleanRoot, nil); !protected {
		_, _ = d.store.AddRecentFolder(req.Path)
	}
	return analyzer.BuildReport(scanRes, cfg), nil
}

// ScanSystemCaches safely inspects user-level macOS app caches, logs, and developer build caches.
func (d *Sift) ScanSystemCaches(ctx context.Context) (model.ScanReport, error) {
	scanCtx, finish := d.beginScan(ctx)
	defer finish()

	win := mygo.CallerWindow(ctx)
	cfg := d.store.Get()

	return scanner.ScanSystemCachesStream(scanCtx, cfg, func(p model.ScanProgress) {
		if win != nil {
			_ = ScanProgressEvent.Emit(win, p)
		}
	}, func(partial model.ScanReport) {
		if win != nil && scanCtx.Err() == nil {
			_ = ScanPartialEvent.Emit(win, partial)
		}
	})
}

// ScanSmartCheckup inspects curated system/dev caches plus key user folders in one unified pass.
func (d *Sift) ScanSmartCheckup(ctx context.Context) (model.ScanReport, error) {
	scanCtx, finish := d.beginScan(ctx)
	defer finish()

	win := mygo.CallerWindow(ctx)
	cfg := d.store.Get()

	return analyzer.RunSmartCheckup(scanCtx, cfg, scanner.SmartCheckupFolders(), func(p model.ScanProgress) {
		if win != nil {
			_ = ScanProgressEvent.Emit(win, p)
		}
	}, func(partial model.ScanReport) {
		if win != nil && scanCtx.Err() == nil {
			_ = ScanPartialEvent.Emit(win, partial)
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

// SaveConfig persists updated whitelist, rules, watch settings, language, and theme.
func (d *Sift) SaveConfig(cfg model.AppConfig) (model.AppConfig, error) {
	saved, err := d.store.Save(cfg)
	if err == nil && d.watcher != nil {
		d.watcher.Sync(saved)
	}
	return saved, err
}

// ResetRules restores default analysis rule thresholds while keeping whitelist & language/theme.
func (d *Sift) ResetRules() (model.AppConfig, error) {
	cfg := d.store.Get()
	cfg.Rules = config.DefaultConfig().Rules
	return d.store.Save(cfg)
}

// AddWhitelist protects a path from being flagged or modified.
func (d *Sift) AddWhitelist(path string) (model.AppConfig, error) {
	saved, err := d.store.AddWhitelist(path)
	if err == nil && d.watcher != nil {
		d.watcher.Sync(saved)
	}
	return saved, err
}

// RemoveWhitelist removes a path from user whitelist protection.
func (d *Sift) RemoveWhitelist(path string) (model.AppConfig, error) {
	saved, err := d.store.RemoveWhitelist(path)
	if err == nil && d.watcher != nil {
		d.watcher.Sync(saved)
	}
	return saved, err
}

// GetWatchStatus returns the live background watcher snapshot and recent activity.
func (d *Sift) GetWatchStatus() model.WatchStatusSnapshot {
	if d.watcher == nil {
		return model.WatchStatusSnapshot{}
	}
	return d.watcher.Snapshot(mygo.App.OpenAtLogin())
}

// AddWatchRule validates, saves, and activates a new watched folder rule.
func (d *Sift) AddWatchRule(rule model.WatchRule) (model.AppConfig, error) {
	cleanPath, err := filepath.Abs(filepath.Clean(strings.TrimSpace(rule.Path)))
	if err != nil {
		return d.store.Get(), fmt.Errorf("invalid folder path: %w", err)
	}
	info, err := os.Stat(cleanPath)
	if err != nil || !info.IsDir() {
		return d.store.Get(), fmt.Errorf("folder does not exist: %s", cleanPath)
	}
	cfg := d.store.Get()
	if protected, note := config.IsPathProtected(cleanPath, cfg.Whitelist); protected {
		return cfg, fmt.Errorf("%s", note)
	}
	rule.Path = cleanPath
	for i, existing := range cfg.Watch.Rules {
		if filepath.Clean(existing.Path) == cleanPath {
			rule.ID = existing.ID
			cfg.Watch.Rules[i] = rule
			saved, saveErr := d.store.Save(cfg)
			if saveErr == nil && d.watcher != nil {
				d.watcher.Sync(saved)
			}
			return saved, saveErr
		}
	}
	cfg.Watch.Rules = append(cfg.Watch.Rules, rule)
	saved, saveErr := d.store.Save(cfg)
	if saveErr == nil && d.watcher != nil {
		d.watcher.Sync(saved)
	}
	return saved, saveErr
}

// UpdateWatchRule updates an existing watched folder rule and re-syncs background watchers.
func (d *Sift) UpdateWatchRule(rule model.WatchRule) (model.AppConfig, error) {
	cfg := d.store.Get()
	for i := range cfg.Watch.Rules {
		if cfg.Watch.Rules[i].ID == rule.ID {
			if rule.Path == "" {
				rule.Path = cfg.Watch.Rules[i].Path
			}
			cfg.Watch.Rules[i] = rule
			break
		}
	}
	saved, err := d.store.Save(cfg)
	if err == nil && d.watcher != nil {
		d.watcher.Sync(saved)
	}
	return saved, err
}

// RemoveWatchRule deletes a watched folder rule and stops its watcher.
func (d *Sift) RemoveWatchRule(ruleID string) (model.AppConfig, error) {
	cfg := d.store.Get()
	filtered := make([]model.WatchRule, 0, len(cfg.Watch.Rules))
	for _, r := range cfg.Watch.Rules {
		if r.ID != ruleID {
			filtered = append(filtered, r)
		}
	}
	cfg.Watch.Rules = filtered
	saved, err := d.store.Save(cfg)
	if err == nil && d.watcher != nil {
		d.watcher.Sync(saved)
	}
	return saved, err
}

// SetWatchPaused pauses or resumes all background folder watchers.
func (d *Sift) SetWatchPaused(paused bool) (model.AppConfig, error) {
	cfg := d.store.Get()
	cfg.Watch.Paused = paused
	saved, err := d.store.Save(cfg)
	if err == nil && d.watcher != nil {
		d.watcher.Sync(saved)
	}
	return saved, err
}

// UndoWatchActivity reverses one automatic move from background watch activity history.
func (d *Sift) UndoWatchActivity(activityID string) (model.WatchStatusSnapshot, error) {
	if d.watcher == nil {
		return model.WatchStatusSnapshot{}, fmt.Errorf("watcher unavailable")
	}
	if _, err := d.watcher.UndoActivity(activityID); err != nil {
		return d.GetWatchStatus(), err
	}
	snap := d.GetWatchStatus()
	if tray := d.currentTray(); tray != nil {
		tray.refresh(snap)
	}
	return snap, nil
}

// ClearWatchActivity clears recorded background watch activity entries.
func (d *Sift) ClearWatchActivity() model.WatchStatusSnapshot {
	if d.watcher == nil {
		return model.WatchStatusSnapshot{}
	}
	snap := d.watcher.ClearActivity()
	if tray := d.currentTray(); tray != nil {
		tray.refresh(snap)
	}
	return snap
}

// SetOpenAtLogin updates the OS login autostart setting for Sift.
func (d *Sift) SetOpenAtLogin(enabled bool) (bool, error) {
	err := mygo.App.SetOpenAtLogin(enabled)
	snap := d.GetWatchStatus()
	if w := d.currentWindow(); w != nil {
		_ = WatchStatusEvent.Emit(w, snap)
	}
	return snap.OpenAtLogin, err
}

// SetTrayLabels updates localized menu bar / tray and notification strings from the frontend.
func (d *Sift) SetTrayLabels(labels model.TrayLabels) {
	if tray := d.currentTray(); tray != nil {
		tray.setLabels(labels)
	}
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
	if !mygo.App.RequestSingleInstanceLock() {
		return
	}

	svc := newSiftService()
	mygo.Bind(svc)

	var quitting atomic.Bool
	mygo.App.OnWindowAllClosed(func() {})
	mygo.App.OnSecondInstance(func([]string, string) {
		svc.showMainWindow()
	})
	mygo.App.OnBeforeQuit(func(*mygo.QuitEvent) {
		quitting.Store(true)
	})
	mygo.App.OnQuitCanceled(func() {
		quitting.Store(false)
	})
	mygo.App.OnQuit(func() {
		svc.watcher.Close()
	})
	mygo.App.OnActivate(func(hasVisibleWindows bool) {
		if !hasVisibleWindows {
			svc.showMainWindow()
		}
	})
	mygo.App.OnNotificationClick(func(id string) {
		svc.showMainWindow()
		if root, ok := strings.CutPrefix(id, notifyOpenPrefix); ok && root != "" {
			if w := svc.currentWindow(); w != nil {
				_ = WatchOpenFolderEvent.Emit(w, root)
			}
		}
	})

	mygo.App.WhenReady(func() {
		openedHidden := mygo.App.WasOpenedAtLogin()
		opts := mygo.WindowOptions{
			Title:           "Sift",
			Width:           400,
			Height:          680,
			MinWidth:        400,
			MinHeight:       580,
			UseContentSize:  true,
			Hidden:          openedHidden,
			BackgroundColor: "light-dark(#f8f8fa, #1e1e1f)",
			StateKey:        "sift-compact-v3",
			URL:             "/",
		}
		configurePlatformWindow(&opts)
		win := mygo.NewWindow(opts)
		svc.setMainWindow(win)

		if openedHidden && runtime.GOOS == "darwin" {
			mygo.App.Dock.Hide()
		}

		win.OnClose(func(e *mygo.CloseEvent) {
			if !quitting.Load() && svc.store.Get().Watch.CloseToTray {
				e.PreventDefault()
				win.Hide()
				if runtime.GOOS == "darwin" {
					mygo.App.Dock.Hide()
				}
			}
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

		tray := newTrayController(
			func() { svc.showMainWindow() },
			func() {
				cfg := svc.store.Get()
				_, _ = svc.SetWatchPaused(!cfg.Watch.Paused)
			},
			func() {
				if _, err := svc.watcher.UndoLatestAuto(); err == nil {
					if tray := svc.currentTray(); tray != nil {
						tray.refresh(svc.GetWatchStatus())
					}
				}
			},
		)
		svc.setTray(tray)

		svc.watcher.Sync(svc.store.Get())
		tray.refresh(svc.GetWatchStatus())
	})

	if err := mygo.App.Run(); err != nil {
		log.Fatal(err)
	}
}
