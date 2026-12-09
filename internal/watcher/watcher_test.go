package watcher

import (
	"context"
	"io"
	"os"
	"path/filepath"
	"sync"
	"testing"
	"time"

	"sift/internal/config"
	"sift/internal/model"
	"sift/internal/organizer"
)

type fakeStream struct {
	mu     sync.Mutex
	events chan []FileEvent
	closed bool
}

func newFakeStream() *fakeStream {
	return &fakeStream{
		events: make(chan []FileEvent, 32),
	}
}

func (f *fakeStream) push(evs ...FileEvent) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if f.closed {
		return
	}
	f.events <- evs
}

func (f *fakeStream) Next(ctx context.Context) ([]FileEvent, error) {
	select {
	case <-ctx.Done():
		return nil, io.EOF
	case evs, ok := <-f.events:
		if !ok {
			return nil, io.EOF
		}
		return evs, nil
	}
}

func (f *fakeStream) Close() error {
	f.mu.Lock()
	defer f.mu.Unlock()
	if !f.closed {
		f.closed = true
		close(f.events)
	}
	return nil
}

type fakeFactory struct {
	mu      sync.Mutex
	streams map[string]*fakeStream
	starts  int
}

func newFakeFactory() *fakeFactory {
	return &fakeFactory{
		streams: make(map[string]*fakeStream),
	}
}

func (ff *fakeFactory) factory(ctx context.Context, root string, ignore func(string, bool) bool) (Stream, error) {
	ff.mu.Lock()
	defer ff.mu.Unlock()
	ff.starts++
	st := newFakeStream()
	ff.streams[filepath.Clean(root)] = st
	return st, nil
}

func (ff *fakeFactory) waitStream(t *testing.T, root string) *fakeStream {
	t.Helper()
	clean := filepath.Clean(root)
	deadline := time.Now().Add(2 * time.Second)
	for time.Now().Before(deadline) {
		ff.mu.Lock()
		st := ff.streams[clean]
		ff.mu.Unlock()
		if st != nil {
			return st
		}
		time.Sleep(5 * time.Millisecond)
	}
	t.Fatalf("timed out waiting for fake stream on %s", root)
	return nil
}

func waitUntil(t *testing.T, timeout time.Duration, cond func() bool, msg string) {
	t.Helper()
	deadline := time.Now().Add(timeout)
	for time.Now().Before(deadline) {
		if cond() {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("timed out: %s", msg)
}

func TestAutoOrganizeAndUndoKeepsManualHistorySeparate(t *testing.T) {
	tmp := t.TempDir()
	dataDir := filepath.Join(tmp, "data")
	watchDir := filepath.Join(tmp, "Downloads")
	if err := os.MkdirAll(watchDir, 0o755); err != nil {
		t.Fatal(err)
	}

	store := config.NewStore(dataDir)
	cfg := config.DefaultConfig()
	cfg.Language = "en"
	cfg.Watch.Rules = []model.WatchRule{
		{
			ID:           "rule-1",
			Path:         watchDir,
			Enabled:      true,
			Strategy:     "by_type",
			Mode:         "auto",
			DelaySeconds: 2,
		},
	}
	cfg, err := store.Save(cfg)
	if err != nil {
		t.Fatal(err)
	}

	org := organizer.New(dataDir)
	ff := newFakeFactory()
	var activityMu sync.Mutex
	var activities []model.WatchActivityEntry

	mgr := NewManager(Options{
		DataDir:       dataDir,
		GetConfig:     store.Get,
		Organizer:     org,
		WatchFactory:  ff.factory,
		ProbeInterval: 15 * time.Millisecond,
		DelayUnit:     20 * time.Millisecond,
		OnActivity: func(e model.WatchActivityEntry) {
			activityMu.Lock()
			activities = append(activities, e)
			activityMu.Unlock()
		},
	})
	defer mgr.Close()

	mgr.Sync(cfg)
	st := ff.waitStream(t, watchDir)

	sample := filepath.Join(watchDir, "report.pdf")
	if err := os.WriteFile(sample, []byte("pdf-data"), 0o644); err != nil {
		t.Fatal(err)
	}
	st.push(FileEvent{Op: OpCreate, Path: "report.pdf", IsDir: false})

	movedPath := filepath.Join(watchDir, "Documents", "report.pdf")
	waitUntil(t, 2*time.Second, func() bool {
		_, err := os.Stat(movedPath)
		return err == nil
	}, "expected report.pdf to be auto-organized into Documents/")

	if _, err := os.Stat(sample); !os.IsNotExist(err) {
		t.Fatalf("expected original file to be moved away, err=%v", err)
	}
	if org.UndoStatus().CanUndo {
		t.Fatalf("manual organize history must remain separate from auto-organize history")
	}

	activityMu.Lock()
	if len(activities) != 1 || activities[0].Mode != "auto" {
		t.Fatalf("unexpected activities: %+v", activities)
	}
	entryID := activities[0].ID
	activityMu.Unlock()

	undone, err := mgr.UndoActivity(entryID)
	if err != nil {
		t.Fatalf("UndoActivity failed: %v", err)
	}
	if !undone.Undone {
		t.Fatalf("expected entry to be marked Undone")
	}
	if _, err := os.Stat(sample); err != nil {
		t.Fatalf("expected report.pdf to be restored: %v", err)
	}
	if _, err := os.Stat(filepath.Join(watchDir, "Documents")); !os.IsNotExist(err) {
		t.Fatalf("expected empty Documents dir created by auto-organize to be removed on undo")
	}
}

func TestTempDownloadIgnoredUntilRenamedAndSettled(t *testing.T) {
	tmp := t.TempDir()
	dataDir := filepath.Join(tmp, "data")
	watchDir := filepath.Join(tmp, "Downloads")
	if err := os.MkdirAll(watchDir, 0o755); err != nil {
		t.Fatal(err)
	}

	store := config.NewStore(dataDir)
	cfg := config.DefaultConfig()
	cfg.Language = "en"
	cfg.Watch.Rules = []model.WatchRule{
		{
			ID:           "rule-temp",
			Path:         watchDir,
			Enabled:      true,
			Strategy:     "by_type",
			Mode:         "auto",
			DelaySeconds: 2,
		},
	}
	cfg, _ = store.Save(cfg)

	org := organizer.New(dataDir)
	ff := newFakeFactory()
	mgr := NewManager(Options{
		DataDir:       dataDir,
		GetConfig:     store.Get,
		Organizer:     org,
		WatchFactory:  ff.factory,
		ProbeInterval: 15 * time.Millisecond,
		DelayUnit:     20 * time.Millisecond,
	})
	defer mgr.Close()
	mgr.Sync(cfg)
	st := ff.waitStream(t, watchDir)

	tempFile := filepath.Join(watchDir, "archive.zip.crdownload")
	if err := os.WriteFile(tempFile, []byte("part"), 0o644); err != nil {
		t.Fatal(err)
	}
	st.push(FileEvent{Op: OpCreate, Path: "archive.zip.crdownload"})
	time.Sleep(100 * time.Millisecond)

	if _, err := os.Stat(tempFile); err != nil {
		t.Fatalf("partial download must never be moved: %v", err)
	}

	// Simulate active write followed by rename to final .pdf
	finalFile := filepath.Join(watchDir, "installer.pdf")
	if err := os.Rename(tempFile, finalFile); err != nil {
		t.Fatal(err)
	}
	st.push(FileEvent{Op: OpRename, Path: "installer.pdf"})

	// Mutate file once during early window to prove stability check waits
	go func() {
		time.Sleep(15 * time.Millisecond)
		_ = os.WriteFile(finalFile, []byte("part-more-bytes"), 0o644)
	}()

	movedPath := filepath.Join(watchDir, "Documents", "installer.pdf")
	waitUntil(t, 2*time.Second, func() bool {
		info, err := os.Stat(movedPath)
		return err == nil && info.Size() == int64(len("part-more-bytes"))
	}, "expected settled file with full final content to be organized")
}

func TestNotifyModeWhitelistSymlinkAndPause(t *testing.T) {
	tmp := t.TempDir()
	dataDir := filepath.Join(tmp, "data")
	watchDir := filepath.Join(tmp, "Desktop")
	if err := os.MkdirAll(watchDir, 0o755); err != nil {
		t.Fatal(err)
	}

	protectedFile := filepath.Join(watchDir, "keep-me.pdf")
	if err := os.WriteFile(protectedFile, []byte("keep"), 0o644); err != nil {
		t.Fatal(err)
	}
	symlinkTarget := filepath.Join(tmp, "outside.txt")
	_ = os.WriteFile(symlinkTarget, []byte("out"), 0o644)
	symlinkPath := filepath.Join(watchDir, "link.txt")
	_ = os.Symlink(symlinkTarget, symlinkPath)

	store := config.NewStore(dataDir)
	cfg := config.DefaultConfig()
	cfg.Language = "en"
	cfg.Whitelist = []string{protectedFile}
	cfg.Watch.Rules = []model.WatchRule{
		{
			ID:           "rule-notify",
			Path:         watchDir,
			Enabled:      true,
			Strategy:     "by_type",
			Mode:         "notify",
			DelaySeconds: 2,
		},
	}
	cfg, _ = store.Save(cfg)

	org := organizer.New(dataDir)
	ff := newFakeFactory()
	var mu sync.Mutex
	var events []model.WatchActivityEntry

	mgr := NewManager(Options{
		DataDir:       dataDir,
		GetConfig:     store.Get,
		Organizer:     org,
		WatchFactory:  ff.factory,
		ProbeInterval: 10 * time.Millisecond,
		DelayUnit:     15 * time.Millisecond,
		OnActivity: func(e model.WatchActivityEntry) {
			mu.Lock()
			events = append(events, e)
			mu.Unlock()
		},
	})
	defer mgr.Close()
	mgr.Sync(cfg)
	st := ff.waitStream(t, watchDir)

	notifyFile := filepath.Join(watchDir, "photo.png")
	if err := os.WriteFile(notifyFile, []byte("png"), 0o644); err != nil {
		t.Fatal(err)
	}
	st.push(
		FileEvent{Op: OpCreate, Path: "keep-me.pdf"},
		FileEvent{Op: OpCreate, Path: "link.txt"},
		FileEvent{Op: OpCreate, Path: "photo.png"},
	)

	waitUntil(t, 2*time.Second, func() bool {
		mu.Lock()
		defer mu.Unlock()
		return len(events) > 0
	}, "expected notify activity for photo.png")

	// Notify mode must NOT move the file, and protected/symlink files must NOT trigger notify
	if _, err := os.Stat(notifyFile); err != nil {
		t.Fatalf("notify mode must not move file: %v", err)
	}
	time.Sleep(80 * time.Millisecond)
	mu.Lock()
	if len(events) != 1 || events[0].SourceName != "photo.png" || events[0].Mode != "notify" {
		t.Fatalf("expected only photo.png notify event, got %+v", events)
	}
	mu.Unlock()

	// Pause must stop active watchers
	cfg.Watch.Paused = true
	cfg, _ = store.Save(cfg)
	mgr.Sync(cfg)
	snap := mgr.Snapshot(false)
	if !snap.Paused || snap.ActiveCount != 0 {
		t.Fatalf("expected paused watcher with 0 active rules, got %+v", snap)
	}

	// Resume restarts watcher
	cfg.Watch.Paused = false
	cfg.Watch.Rules[0].Mode = "auto"
	cfg, _ = store.Save(cfg)
	mgr.Sync(cfg)
	waitUntil(t, 2*time.Second, func() bool {
		return mgr.Snapshot(false).ActiveCount == 1
	}, "expected resumed watcher to report ActiveCount == 1")
}
