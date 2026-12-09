package internal_test

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	"sift/internal/analyzer"
	"sift/internal/cleaner"
	"sift/internal/config"
	"sift/internal/model"
	"sift/internal/organizer"
	"sift/internal/scanner"
)

func createAgedFile(t *testing.T, path string, data []byte, ageDays int) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, data, 0o644); err != nil {
		t.Fatal(err)
	}
	ts := time.Now().Add(-time.Duration(ageDays) * 24 * time.Hour)
	if err := os.Chtimes(path, ts, ts); err != nil {
		t.Fatal(err)
	}
}

func TestScannerAnalyzerCleanerAndOrganizer(t *testing.T) {
	root := t.TempDir()
	dataDir := t.TempDir()

	// Populate test directory with representative macOS junk, duplicates, build cache, and protected file
	createAgedFile(t, filepath.Join(root, ".DS_Store"), []byte("dsstore"), 2)
	createAgedFile(t, filepath.Join(root, "partial.tmp"), []byte("tmp"), 2)
	createAgedFile(t, filepath.Join(root, "OldApp.dmg"), bytes.Repeat([]byte("a"), 200*1024), 45)
	createAgedFile(t, filepath.Join(root, "Screenshot 2025-01-01 at 10.00.00.png"), bytes.Repeat([]byte("p"), 100*1024), 80)

	// Duplicate pair (>64KB)
	dupPayload := bytes.Repeat([]byte("duplicate-content-1234567890"), 4000)
	createAgedFile(t, filepath.Join(root, "report.pdf"), dupPayload, 10)
	createAgedFile(t, filepath.Join(root, "report (1).pdf"), dupPayload, 5)

	// Stale node_modules inside a project
	projDir := filepath.Join(root, "old-project")
	createAgedFile(t, filepath.Join(projDir, "package.json"), []byte(`{"name":"old"}`), 60)
	createAgedFile(t, filepath.Join(projDir, "node_modules", "pkg", "index.js"), bytes.Repeat([]byte("x"), 128*1024), 60)
	oldTime := time.Now().Add(-60 * 24 * time.Hour)
	_ = os.Chtimes(projDir, oldTime, oldTime)
	_ = os.Chtimes(filepath.Join(projDir, "node_modules"), oldTime, oldTime)

	// Protected file
	secretPath := filepath.Join(root, "keep-me.dmg")
	createAgedFile(t, secretPath, bytes.Repeat([]byte("k"), 100*1024), 90)

	store := config.NewStore(dataDir)
	cfg, err := store.AddWhitelist(secretPath)
	if err != nil {
		t.Fatalf("AddWhitelist: %v", err)
	}

	// 1. Scan & Analyze
	scanRes, err := scanner.Scan(context.Background(), root, cfg, nil)
	if err != nil {
		t.Fatalf("Scan failed: %v", err)
	}
	report := analyzer.BuildReport(scanRes, cfg)

	if report.Summary.ProtectedSkippedCount < 1 {
		t.Fatalf("expected protected file to be skipped, got %d", report.Summary.ProtectedSkippedCount)
	}
	if len(report.DuplicateGroups) != 1 {
		t.Fatalf("expected 1 duplicate group, got %d", len(report.DuplicateGroups))
	}
	if report.DuplicateGroups[0].Files[0].Name != "report.pdf" || report.DuplicateGroups[0].Files[0].Recommend != "keep" {
		t.Fatalf("expected report.pdf to be recommended keep, got %+v", report.DuplicateGroups[0].Files)
	}

	foundCategories := map[string]bool{}
	for _, c := range report.JunkCandidates {
		if c.Path == secretPath {
			t.Fatalf("whitelisted path %s must never appear in junk candidates", secretPath)
		}
		if c.Name == ".DS_Store" {
			t.Fatalf(".DS_Store must be skipped when IncludeHidden is false")
		}
		foundCategories[c.Category] = true
	}
	for _, want := range []string{"temp_log", "installer", "build_cache", "duplicate"} {
		if !foundCategories[want] {
			t.Fatalf("expected junk category %q to be detected; found: %+v", want, foundCategories)
		}
	}

	// Verify .DS_Store is detected when IncludeHidden is enabled
	cfgWithHidden := cfg
	cfgWithHidden.Rules.IncludeHidden = true
	scanHiddenRes, err := scanner.Scan(context.Background(), root, cfgWithHidden, nil)
	if err != nil {
		t.Fatalf("Scan with IncludeHidden failed: %v", err)
	}
	hiddenReport := analyzer.BuildReport(scanHiddenRes, cfgWithHidden)
	foundDSStore := false
	for _, c := range hiddenReport.JunkCandidates {
		if c.Name == ".DS_Store" && c.Category == "temp_log" {
			foundDSStore = true
			break
		}
	}
	if !foundDSStore {
		t.Fatalf("expected .DS_Store to be detected when IncludeHidden is true")
	}

	// 2. Cleaner preview & mock trash
	trashed := make([]string, 0)
	cln := cleaner.New(func(p string) error {
		trashed = append(trashed, p)
		return nil
	})
	preview := cln.Preview([]string{filepath.Join(root, "OldApp.dmg"), secretPath}, cfg)
	if preview.AllowedCount != 1 || preview.BlockedCount != 1 {
		t.Fatalf("expected 1 allowed and 1 blocked, got allowed=%d blocked=%d", preview.AllowedCount, preview.BlockedCount)
	}
	batchRes, err := cln.MoveToTrash([]string{filepath.Join(root, "OldApp.dmg"), secretPath}, cfg)
	if err != nil {
		t.Fatalf("MoveToTrash error: %v", err)
	}
	if batchRes.TrashedCount != 1 || batchRes.FailedCount != 1 || len(trashed) != 1 {
		t.Fatalf("unexpected trash batch result: %+v", batchRes)
	}

	// 3. Organizer dry-run, apply, and undo
	org := organizer.New(dataDir)
	plan, err := org.GeneratePlan(model.OrganizeRequest{
		RootPath: root,
		Strategy: "by_type",
	}, cfg)
	if err != nil {
		t.Fatalf("GeneratePlan: %v", err)
	}
	if plan.TotalFiles < 3 {
		t.Fatalf("expected at least 3 top-level files planned for organize, got %d", plan.TotalFiles)
	}
	// Ensure whitelisted file was not included in plan
	for _, act := range plan.Actions {
		if act.SourcePath == secretPath {
			t.Fatalf("whitelisted path %s must not be moved by organizer", secretPath)
		}
	}

	applyRes, err := org.ApplyPlan(plan.PlanID, cfg)
	if err != nil {
		t.Fatalf("ApplyPlan: %v", err)
	}
	if applyRes.MovedCount != plan.TotalFiles || applyRes.FailedCount != 0 {
		t.Fatalf("unexpected apply result: %+v", applyRes)
	}
	if !org.UndoStatus().CanUndo {
		t.Fatalf("expected CanUndo=true after applying plan")
	}

	// Verify report.pdf moved into localized Documents/report.pdf under default "en" config
	movedReport := filepath.Join(root, "Documents", "report.pdf")
	if _, err := os.Stat(movedReport); err != nil {
		t.Fatalf("expected report.pdf to be moved to %s: %v", movedReport, err)
	}

	// Undo organization and verify file is restored
	undoRes, err := org.UndoLast()
	if err != nil {
		t.Fatalf("UndoLast: %v", err)
	}
	if undoRes.MovedCount != plan.TotalFiles {
		t.Fatalf("expected %d files restored, got %d", plan.TotalFiles, undoRes.MovedCount)
	}
	if _, err := os.Stat(filepath.Join(root, "report.pdf")); err != nil {
		t.Fatalf("expected report.pdf restored to root: %v", err)
	}
}

func TestStreamBuilderParityAndProtection(t *testing.T) {
	root := t.TempDir()
	dataDir := t.TempDir()

	createAgedFile(t, filepath.Join(root, ".DS_Store"), []byte("dsstore"), 2)
	createAgedFile(t, filepath.Join(root, "OldInstaller.dmg"), bytes.Repeat([]byte("a"), 200*1024), 45)
	secretPath := filepath.Join(root, "protected.dmg")
	createAgedFile(t, secretPath, bytes.Repeat([]byte("k"), 200*1024), 45)

	store := config.NewStore(dataDir)
	cfg, err := store.AddWhitelist(secretPath)
	if err != nil {
		t.Fatalf("AddWhitelist: %v", err)
	}

	builder := analyzer.NewBuilder(root, time.Now(), cfg)
	var deltaCount int
	scanRes, err := scanner.ScanStream(context.Background(), root, cfg, nil, func(entries []model.FileEntry, emptyDirs []model.FileEntry) {
		deltaCount += len(entries) + len(emptyDirs)
		builder.AddEntries(entries)
		builder.AddEmptyDirs(emptyDirs)
	})
	if err != nil {
		t.Fatalf("ScanStream failed: %v", err)
	}
	if deltaCount == 0 {
		t.Fatalf("expected ScanStream to emit deltas")
	}

	streamSnap := builder.Snapshot(analyzer.SnapshotMeta{
		TotalFiles:            scanRes.TotalFiles,
		TotalDirs:             scanRes.TotalDirs,
		TotalSize:             scanRes.TotalSize,
		ProtectedSkippedCount: scanRes.ProtectedSkippedCount,
		Duration:              scanRes.Duration,
	})
	fullReport := analyzer.BuildReport(scanRes, cfg)

	if len(streamSnap.JunkCandidates) != len(fullReport.JunkCandidates) {
		t.Fatalf("stream candidates=%d, full=%d", len(streamSnap.JunkCandidates), len(fullReport.JunkCandidates))
	}
	if len(streamSnap.LargestFiles) != len(fullReport.LargestFiles) {
		t.Fatalf("stream largest=%d, full=%d", len(streamSnap.LargestFiles), len(fullReport.LargestFiles))
	}
	for _, c := range streamSnap.JunkCandidates {
		if c.Path == secretPath {
			t.Fatalf("whitelisted path %s must never appear in partial snapshot", secretPath)
		}
	}
}

func TestRunSmartCheckup(t *testing.T) {
	fakeHome := t.TempDir()
	t.Setenv("HOME", fakeHome)
	t.Setenv("USERPROFILE", fakeHome)
	t.Setenv("LOCALAPPDATA", filepath.Join(fakeHome, "AppData", "Local"))

	downloads := filepath.Join(fakeHome, "Downloads")
	desktop := filepath.Join(fakeHome, "Desktop")

	dmgPath := filepath.Join(downloads, "AppInstaller.dmg")
	createAgedFile(t, dmgPath, bytes.Repeat([]byte("a"), 256*1024), 45)
	protectedDmg := filepath.Join(downloads, "Protected.dmg")
	createAgedFile(t, protectedDmg, bytes.Repeat([]byte("k"), 256*1024), 45)

	dupData := bytes.Repeat([]byte("dup-smart-checkup-12345"), 4000)
	createAgedFile(t, filepath.Join(desktop, "note.pdf"), dupData, 15)
	createAgedFile(t, filepath.Join(desktop, "note copy.pdf"), dupData, 5)

	cfg := config.DefaultConfig()
	cfg.Whitelist = []string{protectedDmg}

	var partials int
	report, err := analyzer.RunSmartCheckup(
		context.Background(),
		cfg,
		[]string{downloads, desktop},
		nil,
		func(p model.ScanReport) {
			if p.RootPath != scanner.SmartCheckupVirtualPath {
				t.Errorf("partial rootPath = %q, want %q", p.RootPath, scanner.SmartCheckupVirtualPath)
			}
			partials++
		},
	)
	if err != nil {
		t.Fatalf("RunSmartCheckup failed: %v", err)
	}
	if report.RootPath != scanner.SmartCheckupVirtualPath {
		t.Fatalf("report.RootPath = %q, want %q", report.RootPath, scanner.SmartCheckupVirtualPath)
	}
	if partials == 0 {
		t.Fatalf("expected RunSmartCheckup to emit partial reports")
	}
	if len(report.DuplicateGroups) != 1 {
		t.Fatalf("expected 1 duplicate group, got %d", len(report.DuplicateGroups))
	}

	seenDmg := false
	for _, c := range report.JunkCandidates {
		if c.Path == protectedDmg {
			t.Fatalf("whitelisted path %s must never appear in smart checkup report", protectedDmg)
		}
		if c.Path == dmgPath {
			seenDmg = true
			if c.RelPath != "Downloads/AppInstaller.dmg" {
				t.Fatalf("expected prefixed RelPath Downloads/AppInstaller.dmg, got %q", c.RelPath)
			}
		}
	}
	if !seenDmg {
		t.Fatalf("expected installer %s in smart checkup candidates", dmgPath)
	}
}
