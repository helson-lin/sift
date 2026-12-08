package scanner

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"testing"

	"sift/internal/config"
)

func TestScanSkipsSymlinksGitAndTreatsBundlesAtomically(t *testing.T) {
	root := t.TempDir()

	// Regular file
	regularFile := filepath.Join(root, "hello.txt")
	if err := os.WriteFile(regularFile, []byte("hello world"), 0o644); err != nil {
		t.Fatal(err)
	}

	// .git folder should be skipped completely
	gitObj := filepath.Join(root, ".git", "objects", "abc")
	if err := os.MkdirAll(filepath.Dir(gitObj), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(gitObj, []byte("git-internal"), 0o644); err != nil {
		t.Fatal(err)
	}

	// macOS bundle should be recorded as a single atomic entry, not descended into
	bundleInner := filepath.Join(root, "Tool.app", "Contents", "MacOS", "Tool")
	if err := os.MkdirAll(filepath.Dir(bundleInner), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(bundleInner, []byte("binary-payload"), 0o644); err != nil {
		t.Fatal(err)
	}

	// Symlink loop pointing back to root must not cause infinite traversal or escape
	_ = os.Symlink(root, filepath.Join(root, "loop-back"))

	cfg := config.DefaultConfig()
	res, err := Scan(context.Background(), root, cfg, nil)
	if err != nil {
		t.Fatalf("Scan failed: %v", err)
	}

	var sawRegular, sawBundle bool
	for _, e := range res.Entries {
		if e.Path == regularFile {
			sawRegular = true
		}
		if e.Path == filepath.Join(root, "Tool.app") {
			sawBundle = true
			if !e.IsBundle {
				t.Fatalf("expected Tool.app to have IsBundle=true")
			}
		}
		if e.Path == bundleInner {
			t.Fatalf("scanner must not descend into macOS bundle %q", bundleInner)
		}
		if e.Path == gitObj {
			t.Fatalf("scanner must skip .git contents %q", gitObj)
		}
	}

	if !sawRegular || !sawBundle {
		t.Fatalf("expected both regularFile (%v) and Tool.app bundle (%v) in entries", sawRegular, sawBundle)
	}
}

func TestScanRespectsContextCancellation(t *testing.T) {
	root := t.TempDir()
	if err := os.WriteFile(filepath.Join(root, "a.txt"), []byte("data"), 0o644); err != nil {
		t.Fatal(err)
	}

	ctx, cancel := context.WithCancel(context.Background())
	cancel()

	_, err := Scan(ctx, root, config.DefaultConfig(), nil)
	if !errors.Is(err, context.Canceled) {
		t.Fatalf("expected context.Canceled, got %v", err)
	}
}

func TestAllKnownCategoryFoldersCoversAllSupportedLocales(t *testing.T) {
	known := AllKnownCategoryFolders()
	locales := []string{"en", "zh-CN", "zh-TW", "ja", "ko", "de", "fr", "es"}
	keys := []string{"images", "videos", "audio", "documents", "archives", "installers", "code", "apps", "folders", "other"}

	for _, loc := range locales {
		for _, k := range keys {
			name := LocalizedFolderName(k, loc)
			if name == "" {
				t.Errorf("LocalizedFolderName(%q, %q) returned empty string", k, loc)
			}
			if !known[name] {
				t.Errorf("AllKnownCategoryFolders() missing %q (locale=%q key=%q)", name, loc, k)
			}
		}
	}
}
