package main

import (
	"context"
	_ "embed"
	"errors"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"time"

	"sift/internal/model"
	"sift/internal/watcher"

	"github.com/egoist/mygo"
)

//go:embed resources/tray.png
var trayIconPNG []byte

const notifyOpenPrefix = "watch-open:"

type mygoWatchStream struct {
	fw *mygo.FileWatcher
}

func (s *mygoWatchStream) Next(ctx context.Context) ([]watcher.FileEvent, error) {
	evs, err := s.fw.Next(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]watcher.FileEvent, 0, len(evs))
	for _, ev := range evs {
		var op watcher.EventOp
		switch ev.Op {
		case mygo.FileCreate:
			op = watcher.OpCreate
		case mygo.FileWrite:
			op = watcher.OpWrite
		case mygo.FileRemove:
			op = watcher.OpRemove
		case mygo.FileRename:
			op = watcher.OpRename
		default:
			continue
		}
		out = append(out, watcher.FileEvent{
			Op:    op,
			Path:  ev.Path,
			IsDir: ev.IsDir,
		})
	}
	return out, nil
}

func (s *mygoWatchStream) Close() error {
	return s.fw.Close()
}

func mygoWatchFactory(ctx context.Context, root string, ignore func(relPath string, isDir bool) bool) (watcher.Stream, error) {
	fw, err := mygo.WatchFiles(ctx, root, mygo.FileWatchOptions{
		Recursive: false,
		Ignore:    ignore,
		Debounce:  150 * time.Millisecond,
		MaxDelay:  500 * time.Millisecond,
	})
	if err != nil {
		return nil, err
	}
	return &mygoWatchStream{fw: fw}, nil
}

func defaultTrayLabels() model.TrayLabels {
	return model.TrayLabels{
		OpenApp:          "Open Sift",
		PauseWatch:       "Pause Auto-Organize",
		ResumeWatch:      "Resume Auto-Organize",
		StatusWatching:   "Watching {count} folder(s)",
		StatusPaused:     "Auto-organize paused",
		StatusIdle:       "No watched folders",
		UndoLastAuto:     "Undo Last Auto-Organize ({name})",
		QuitApp:          "Quit Sift",
		NotifAutoTitle:   "Auto-organized",
		NotifAutoBody:    "{name} → {target}",
		NotifNotifyTitle: "New file ready to organize",
		NotifNotifyBody:  "{name} in {folder}",
	}
}

type trayController struct {
	mu           sync.Mutex
	tray         *mygo.Tray
	menu         *mygo.Menu
	openItem     *mygo.MenuItem
	statusItem   *mygo.MenuItem
	toggleItem   *mygo.MenuItem
	undoItem     *mygo.MenuItem
	quitItem     *mygo.MenuItem
	labels       model.TrayLabels
	lastSnapshot model.WatchStatusSnapshot
	onOpen       func()
	onToggle     func()
	onUndo       func()
}

func newTrayController(onOpen, onToggle, onUndo func()) *trayController {
	tc := &trayController{
		labels:   defaultTrayLabels(),
		onOpen:   onOpen,
		onToggle: onToggle,
		onUndo:   onUndo,
	}

	tc.openItem = &mygo.MenuItem{
		ID:    "open",
		Label: tc.labels.OpenApp,
		Click: func(*mygo.MenuItem, *mygo.Window) {
			if tc.onOpen != nil {
				tc.onOpen()
			}
		},
	}
	tc.statusItem = &mygo.MenuItem{
		ID:       "status",
		Label:    tc.labels.StatusIdle,
		Disabled: true,
	}
	tc.toggleItem = &mygo.MenuItem{
		ID:       "toggle",
		Label:    tc.labels.PauseWatch,
		Disabled: true,
		Click: func(*mygo.MenuItem, *mygo.Window) {
			if tc.onToggle != nil {
				tc.onToggle()
			}
		},
	}
	tc.undoItem = &mygo.MenuItem{
		ID:     "undo",
		Label:  tc.labels.UndoLastAuto,
		Hidden: true,
		Click: func(*mygo.MenuItem, *mygo.Window) {
			if tc.onUndo != nil {
				tc.onUndo()
			}
		},
	}
	tc.quitItem = &mygo.MenuItem{
		ID:    "quit",
		Label: tc.labels.QuitApp,
		Role:  mygo.RoleQuit,
	}

	tc.menu = mygo.NewMenu([]*mygo.MenuItem{
		tc.openItem,
		mygo.Separator(),
		tc.statusItem,
		tc.toggleItem,
		tc.undoItem,
		mygo.Separator(),
		tc.quitItem,
	})

	tray, err := mygo.NewTray(mygo.TrayOptions{
		ID:             "sift-tray",
		Icon:           trayIconPNG,
		IconIsTemplate: true,
		ToolTip:        "Sift",
		Menu:           tc.menu,
	})
	if err == nil {
		tc.tray = tray
	}
	return tc
}

func (tc *trayController) setLabels(labels model.TrayLabels) {
	def := defaultTrayLabels()
	if strings.TrimSpace(labels.OpenApp) == "" {
		labels.OpenApp = def.OpenApp
	}
	if strings.TrimSpace(labels.PauseWatch) == "" {
		labels.PauseWatch = def.PauseWatch
	}
	if strings.TrimSpace(labels.ResumeWatch) == "" {
		labels.ResumeWatch = def.ResumeWatch
	}
	if strings.TrimSpace(labels.StatusWatching) == "" {
		labels.StatusWatching = def.StatusWatching
	}
	if strings.TrimSpace(labels.StatusPaused) == "" {
		labels.StatusPaused = def.StatusPaused
	}
	if strings.TrimSpace(labels.StatusIdle) == "" {
		labels.StatusIdle = def.StatusIdle
	}
	if strings.TrimSpace(labels.UndoLastAuto) == "" {
		labels.UndoLastAuto = def.UndoLastAuto
	}
	if strings.TrimSpace(labels.QuitApp) == "" {
		labels.QuitApp = def.QuitApp
	}
	if strings.TrimSpace(labels.NotifAutoTitle) == "" {
		labels.NotifAutoTitle = def.NotifAutoTitle
	}
	if strings.TrimSpace(labels.NotifAutoBody) == "" {
		labels.NotifAutoBody = def.NotifAutoBody
	}
	if strings.TrimSpace(labels.NotifNotifyTitle) == "" {
		labels.NotifNotifyTitle = def.NotifNotifyTitle
	}
	if strings.TrimSpace(labels.NotifNotifyBody) == "" {
		labels.NotifNotifyBody = def.NotifNotifyBody
	}

	tc.mu.Lock()
	tc.labels = labels
	snap := tc.lastSnapshot
	tc.mu.Unlock()

	tc.applyMenu(snap, labels)
}

func (tc *trayController) refresh(snap model.WatchStatusSnapshot) {
	tc.mu.Lock()
	tc.lastSnapshot = snap
	labels := tc.labels
	tc.mu.Unlock()

	tc.applyMenu(snap, labels)
}

func (tc *trayController) applyMenu(snap model.WatchStatusSnapshot, labels model.TrayLabels) {
	if tc == nil || tc.menu == nil {
		return
	}

	tc.openItem.SetLabel(labels.OpenApp)
	tc.quitItem.SetLabel(labels.QuitApp)

	hasRules := len(snap.Rules) > 0
	var statusText string
	switch {
	case !hasRules:
		statusText = labels.StatusIdle
	case snap.Paused:
		statusText = labels.StatusPaused
	case snap.ActiveCount > 0:
		statusText = strings.ReplaceAll(labels.StatusWatching, "{count}", strconv.Itoa(snap.ActiveCount))
	default:
		statusText = labels.StatusIdle
	}
	tc.statusItem.SetLabel(statusText)

	if snap.Paused {
		tc.toggleItem.SetLabel(labels.ResumeWatch)
	} else {
		tc.toggleItem.SetLabel(labels.PauseWatch)
	}
	tc.toggleItem.SetEnabled(hasRules)

	var latestAuto *model.WatchActivityEntry
	for i := range snap.RecentActivity {
		a := &snap.RecentActivity[i]
		if a.Mode == "auto" && !a.Undone {
			latestAuto = a
			break
		}
	}
	if latestAuto != nil {
		undoText := strings.ReplaceAll(labels.UndoLastAuto, "{name}", latestAuto.SourceName)
		tc.undoItem.SetLabel(undoText)
		tc.undoItem.SetVisible(true)
		tc.undoItem.SetEnabled(true)
	} else {
		tc.undoItem.SetVisible(false)
		tc.undoItem.SetEnabled(false)
	}

	if tc.tray != nil {
		tc.tray.SetToolTip("Sift — " + statusText)
	}
}

func (tc *trayController) sendNotification(entry model.WatchActivityEntry, cfg model.AppConfig) {
	if tc == nil || !mygo.NotificationsSupported() {
		return
	}
	if entry.Mode == "auto" && !cfg.Watch.Notify {
		return
	}

	tc.mu.Lock()
	labels := tc.labels
	tc.mu.Unlock()

	var title, body string
	if entry.Mode == "notify" {
		title = labels.NotifNotifyTitle
		body = strings.ReplaceAll(labels.NotifNotifyBody, "{name}", entry.SourceName)
		body = strings.ReplaceAll(body, "{folder}", filepath.Base(entry.RootPath))
	} else {
		title = labels.NotifAutoTitle
		body = strings.ReplaceAll(labels.NotifAutoBody, "{name}", entry.SourceName)
		body = strings.ReplaceAll(body, "{target}", entry.TargetRel)
	}

	n := mygo.NewNotification(mygo.NotificationOptions{
		ID:     notifyOpenPrefix + entry.RootPath,
		Group:  "sift-watch",
		Title:  title,
		Body:   body,
		Silent: true,
	})
	go func() {
		err := n.Show()
		if err != nil && !errors.Is(err, mygo.ErrNotificationsDenied) {
			return
		}
	}()
}

func resolveEffectiveLanguage(cfg model.AppConfig) string {
	lang := cfg.Language
	if lang != "" && lang != "system" {
		return lang
	}
	tag := strings.ToLower(strings.ReplaceAll(mygo.App.Locale(), "_", "-"))
	switch {
	case strings.HasPrefix(tag, "zh-tw"), strings.HasPrefix(tag, "zh-hk"), strings.HasPrefix(tag, "zh-mo"), strings.HasPrefix(tag, "zh-hant"):
		return "zh-TW"
	case strings.HasPrefix(tag, "zh"):
		return "zh-CN"
	case strings.HasPrefix(tag, "ja"):
		return "ja"
	case strings.HasPrefix(tag, "ko"):
		return "ko"
	case strings.HasPrefix(tag, "de"):
		return "de"
	case strings.HasPrefix(tag, "fr"):
		return "fr"
	case strings.HasPrefix(tag, "es"):
		return "es"
	default:
		return "en"
	}
}
