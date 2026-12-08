package organizer

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"sift/internal/config"
	"sift/internal/model"
)

func mustWriteFile(t *testing.T, path string, content string) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
}

func TestOrganizerExclusionsCollisionRenameAndSafeUndo(t *testing.T) {
	root := t.TempDir()
	dataDir := t.TempDir()

	// Pre-existing file inside destination folder to trigger collision-safe rename.
	existingDest := filepath.Join(root, "Documents", "notes.txt")
	mustWriteFile(t, existingDest, "existing-content")

	// Top-level files to organize.
	collideSrc := filepath.Join(root, "notes.txt")
	excludedSrc := filepath.Join(root, "skip-me.pdf")
	lateWhitelistSrc := filepath.Join(root, "protect-later.md")
	mustWriteFile(t, collideSrc, "new-content")
	mustWriteFile(t, excludedSrc, "excluded-content")
	mustWriteFile(t, lateWhitelistSrc, "secret-content")

	cfg := config.DefaultConfig()
	org := New(dataDir)

	plan, err := org.GeneratePlan(model.OrganizeRequest{
		RootPath: root,
		Strategy: "by_type",
		Language: "en",
	}, cfg)
	if err != nil {
		t.Fatalf("GeneratePlan failed: %v", err)
	}

	var foundCollide bool
	for _, act := range plan.Actions {
		if act.SourcePath == collideSrc {
			foundCollide = true
			if !act.ConflictRename {
				t.Fatalf("expected ConflictRename=true for colliding file %+v", act)
			}
		}
	}
	if !foundCollide {
		t.Fatalf("expected %q in organize plan actions", collideSrc)
	}

	// Whitelist lateWhitelistSrc after preview; exclude excludedSrc.
	cfgAfter := config.DefaultConfig()
	cfgAfter.Whitelist = []string{lateWhitelistSrc}

	applyRes, err := org.ApplyPlanContext(context.Background(), plan.PlanID, []string{excludedSrc}, cfgAfter, nil)
	if err != nil {
		t.Fatalf("ApplyPlanContext failed: %v", err)
	}
	if applyRes.MovedCount != 1 {
		t.Fatalf("expected exactly 1 moved file (notes.txt), got %+v", applyRes)
	}

	// Re-applying consumed plan must fail.
	if _, err := org.ApplyPlan(plan.PlanID, cfgAfter); err == nil {
		t.Fatalf("expected error when re-applying consumed plan ID")
	}

	// Existing destination content must never be overwritten.
	gotExisting, err := os.ReadFile(existingDest)
	if err != nil || string(gotExisting) != "existing-content" {
		t.Fatalf("existing destination file was modified: %q err=%v", string(gotExisting), err)
	}

	// Excluded and late-whitelisted files must remain in root.
	if _, err := os.Stat(excludedSrc); err != nil {
		t.Fatalf("excluded file should remain in root: %v", err)
	}
	if _, err := os.Stat(lateWhitelistSrc); err != nil {
		t.Fatalf("late-whitelisted file should remain in root: %v", err)
	}

	// Undo must restore notes.txt to root while leaving pre-existing Documents/notes.txt intact.
	undoRes, err := org.UndoLast()
	if err != nil {
		t.Fatalf("UndoLast failed: %v", err)
	}
	if undoRes.MovedCount != 1 {
		t.Fatalf("expected 1 restored file, got %+v", undoRes)
	}
	restored, err := os.ReadFile(collideSrc)
	if err != nil || string(restored) != "new-content" {
		t.Fatalf("restored file mismatch: %q err=%v", string(restored), err)
	}
	if _, err := os.Stat(existingDest); err != nil {
		t.Fatalf("pre-existing file in Documents must not be removed by undo: %v", err)
	}
}

func TestOrganizerBundlesDirsSymlinksAndUndoPreservesNonEmptyDirs(t *testing.T) {
	root := t.TempDir()
	dataDir := t.TempDir()

	// macOS bundle (.app) should be treated as atomic movable item under Applications.
	bundleFile := filepath.Join(root, "Demo.app", "Contents", "Info.plist")
	mustWriteFile(t, bundleFile, "<plist/>")

	// Ordinary directory should be skipped when OrganizeDirs=false and moved when OrganizeDirs=true.
	plainDirFile := filepath.Join(root, "MiscFolder", "readme.txt")
	mustWriteFile(t, plainDirFile, "hello")

	// Known localized category folder and YYYY-MM folder must always be skipped.
	mustWriteFile(t, filepath.Join(root, "文档资料", "already.pdf"), "pdf")
	mustWriteFile(t, filepath.Join(root, "2026-01", "archived.txt"), "old")

	// Symlink must be skipped.
	linkTarget := filepath.Join(t.TempDir(), "external.txt")
	mustWriteFile(t, linkTarget, "external")
	_ = os.Symlink(linkTarget, filepath.Join(root, "link.txt"))

	cfg := config.DefaultConfig()
	org := New(dataDir)

	planNoDirs, err := org.GeneratePlan(model.OrganizeRequest{
		RootPath:     root,
		Strategy:     "by_type",
		OrganizeDirs: false,
		Language:     "en",
	}, cfg)
	if err != nil {
		t.Fatalf("GeneratePlan (OrganizeDirs=false) failed: %v", err)
	}
	if planNoDirs.TotalFiles != 1 || planNoDirs.Actions[0].SourceName != "Demo.app" || planNoDirs.Actions[0].TargetFolder != "Apps & Bundles" {
		t.Fatalf("expected only Demo.app -> Apps & Bundles, got %+v", planNoDirs.Actions)
	}

	planWithDirs, err := org.GeneratePlan(model.OrganizeRequest{
		RootPath:     root,
		Strategy:     "by_type",
		OrganizeDirs: true,
		Language:     "en",
	}, cfg)
	if err != nil {
		t.Fatalf("GeneratePlan (OrganizeDirs=true) failed: %v", err)
	}
	if planWithDirs.TotalFiles != 2 {
		t.Fatalf("expected Demo.app and MiscFolder (2 items), got %+v", planWithDirs.Actions)
	}

	if _, err := org.ApplyPlan(planWithDirs.PlanID, cfg); err != nil {
		t.Fatalf("ApplyPlan failed: %v", err)
	}

	// Simulate user placing a new file inside the created Apps & Bundles folder before Undo.
	userExtraFile := filepath.Join(root, "Apps & Bundles", "UserAdded.txt")
	mustWriteFile(t, userExtraFile, "keep-this")

	if _, err := org.UndoLast(); err != nil {
		t.Fatalf("UndoLast failed: %v", err)
	}

	// Demo.app and MiscFolder restored, and user's new file inside Applications must NOT be deleted.
	if _, err := os.Stat(bundleFile); err != nil {
		t.Fatalf("expected Demo.app contents restored: %v", err)
	}
	if _, err := os.Stat(plainDirFile); err != nil {
		t.Fatalf("expected MiscFolder contents restored: %v", err)
	}
	if _, err := os.Stat(userExtraFile); err != nil {
		t.Fatalf("undo must never recursively delete non-empty created dir: %v", err)
	}
}

func TestOrganizerInvalidPlanIDReturnsError(t *testing.T) {
	org := New(t.TempDir())
	if _, err := org.ApplyPlan("non-existent-plan", config.DefaultConfig()); err == nil {
		t.Fatalf("expected error for unknown plan ID")
	}
}
