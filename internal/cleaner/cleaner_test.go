package cleaner

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"sift/internal/config"
)

func TestCleanerPreviewAndRevalidationAtExecution(t *testing.T) {
	dir := t.TempDir()
	okFile := filepath.Join(dir, "old.dmg")
	lateProtected := filepath.Join(dir, "later-protected.zip")
	missingFile := filepath.Join(dir, "does-not-exist.txt")

	if err := os.WriteFile(okFile, []byte("installer-bytes"), 0o644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(lateProtected, []byte("important-bytes"), 0o644); err != nil {
		t.Fatal(err)
	}

	cfgBefore := config.DefaultConfig()
	var trashed []string
	svc := New(func(path string) error {
		trashed = append(trashed, path)
		return nil
	})

	// Preview allows both existing files, blocks missing file, and deduplicates paths.
	preview := svc.Preview([]string{okFile, okFile, lateProtected, missingFile, ""}, cfgBefore)
	if preview.TotalCount != 3 || preview.AllowedCount != 2 || preview.BlockedCount != 1 {
		t.Fatalf("unexpected preview counts: %+v", preview)
	}

	// Whitelist lateProtected AFTER preview — execution must independently re-check protection.
	cfgAfter := config.DefaultConfig()
	cfgAfter.Whitelist = []string{lateProtected}

	res, err := svc.MoveToTrash([]string{okFile, lateProtected, missingFile}, cfgAfter)
	if err != nil {
		t.Fatalf("MoveToTrash returned unexpected error: %v", err)
	}
	if res.TrashedCount != 1 || res.FailedCount != 2 {
		t.Fatalf("expected 1 trashed and 2 failed, got %+v", res)
	}
	if len(trashed) != 1 || trashed[0] != okFile {
		t.Fatalf("expected only %q to be trashed, got %v", okFile, trashed)
	}
}

func TestCleanerPartialFailureAndCancellation(t *testing.T) {
	dir := t.TempDir()
	f1 := filepath.Join(dir, "a.tmp")
	f2 := filepath.Join(dir, "b.tmp")
	f3 := filepath.Join(dir, "c.tmp")
	for _, f := range []string{f1, f2, f3} {
		if err := os.WriteFile(f, []byte("12345"), 0o644); err != nil {
			t.Fatal(err)
		}
	}

	cfg := config.DefaultConfig()

	// Partial failure: f2 fails in TrashFunc, f1 & f3 succeed.
	svcPartial := New(func(path string) error {
		if path == f2 {
			return errors.New("permission denied")
		}
		return nil
	})
	partialRes, err := svcPartial.MoveToTrash([]string{f1, f2, f3}, cfg)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if partialRes.TrashedCount != 2 || partialRes.FailedCount != 1 || partialRes.ReclaimedBytes != 10 {
		t.Fatalf("unexpected partial batch result: %+v", partialRes)
	}
	if partialRes.Results[1].Success || partialRes.Results[1].Error == "" {
		t.Fatalf("expected failure details on item 2, got %+v", partialRes.Results[1])
	}

	// Cancellation mid-batch stops before processing remaining items.
	ctx, cancel := context.WithCancel(context.Background())
	var called int
	svcCancel := New(func(path string) error {
		called++
		cancel()
		return nil
	})
	cancelRes, err := svcCancel.MoveToTrashContext(ctx, []string{f1, f2, f3}, cfg, nil)
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("expected context.Canceled, got %v", err)
	}
	if called != 1 || cancelRes.TrashedCount != 1 {
		t.Fatalf("expected cancellation after 1 item, got called=%d trashed=%d", called, cancelRes.TrashedCount)
	}
}

func TestCleanerNilTrashHandlerErrors(t *testing.T) {
	svc := New(nil)
	if _, err := svc.MoveToTrash([]string{"/tmp/anything"}, config.DefaultConfig()); err == nil {
		t.Fatalf("expected error when TrashFunc is nil")
	}
}
