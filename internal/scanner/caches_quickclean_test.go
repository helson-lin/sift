package scanner

import (
	"bytes"
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	"sift/internal/config"
	"sift/internal/model"
)

func writeSizedAgedFile(t *testing.T, path string, sizeBytes int, ageDays int) {
	t.Helper()
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, bytes.Repeat([]byte("x"), sizeBytes), 0o644); err != nil {
		t.Fatal(err)
	}
	ts := time.Now().Add(-time.Duration(ageDays) * 24 * time.Hour)
	if err := os.Chtimes(path, ts, ts); err != nil {
		t.Fatal(err)
	}
}

func TestCollectAndScanWindowsCDriveQuickClean(t *testing.T) {
	home := t.TempDir()
	localAppData := filepath.Join(home, "AppData", "Local")
	roamingAppData := filepath.Join(home, "AppData", "Roaming")
	tempDir := filepath.Join(localAppData, "Temp")

	// 1. User Temp file (>512KB, aged) -> should be detected as safe app_cache
	tempBlob := filepath.Join(tempDir, "old-update.tmp")
	writeSizedAgedFile(t, tempBlob, 800<<10, 5)

	// 2. Chrome Cache (>2MB) vs Chrome Cookies (must NEVER be included)
	chromeBase := filepath.Join(localAppData, "Google", "Chrome", "User Data", "Default")
	writeSizedAgedFile(t, filepath.Join(chromeBase, "Cache", "data_1"), 3<<20, 3)
	writeSizedAgedFile(t, filepath.Join(chromeBase, "Cookies"), 4<<20, 3)

	// 3. Developer cache (npm-cache >1MB)
	writeSizedAgedFile(t, filepath.Join(localAppData, "npm-cache", "pkg.tgz"), 2<<20, 10)

	// 4. Electron app cache under Roaming (%APPDATA%\Discord\Cache) vs Microsoft folder (must be skipped)
	writeSizedAgedFile(t, filepath.Join(roamingAppData, "Discord", "Cache", "f_001"), 3<<20, 4)
	writeSizedAgedFile(t, filepath.Join(roamingAppData, "Microsoft", "Cache", "cred.dat"), 3<<20, 4)

	// 5. Aged Windows installer (.msi >2MB, >14d) vs recent installer (1d, skipped)
	oldMsi := filepath.Join(home, "Downloads", "Tool-1.0.msi")
	recentMsi := filepath.Join(home, "Downloads", "Fresh-2.0.msi")
	writeSizedAgedFile(t, oldMsi, 3<<20, 20)
	writeSizedAgedFile(t, recentMsi, 3<<20, 1)

	cfg := config.DefaultConfig()
	var specs []cacheTargetSpec
	seen := make(map[string]bool)
	addSpec := func(sp cacheTargetSpec) {
		c := filepath.Clean(sp.path)
		if !seen[c] {
			seen[c] = true
			sp.path = c
			specs = append(specs, sp)
		}
	}

	collectWindowsCacheSpecs(home, localAppData, roamingAppData, tempDir, cfg, addSpec)

	var partialReports int
	report, err := scanCacheSpecs(context.Background(), specs, cfg, nil, func(partial model.ScanReport) {
		if len(partial.JunkCandidates) > 0 {
			partialReports++
		}
	})
	if err != nil {
		t.Fatalf("scanCacheSpecs failed: %v", err)
	}
	if partialReports == 0 {
		t.Fatalf("expected at least one non-empty partial report during cache scan")
	}

	found := make(map[string]string)
	for _, cand := range report.JunkCandidates {
		found[cand.Path] = cand.Category
	}

	wantPaths := map[string]string{
		tempBlob:                                     "app_cache",
		filepath.Join(chromeBase, "Cache"):           "app_cache",
		filepath.Join(localAppData, "npm-cache"):     "dev_cache",
		filepath.Join(roamingAppData, "Discord", "Cache"): "app_cache",
		oldMsi:                                       "installer",
	}
	for p, wantCat := range wantPaths {
		gotCat, ok := found[p]
		if !ok {
			t.Errorf("expected C-drive quick-clean target %q to be detected; found=%v", p, found)
		} else if gotCat != wantCat {
			t.Errorf("target %q category = %q, want %q", p, gotCat, wantCat)
		}
	}

	// Must never include browser Cookies, Microsoft Roaming dir, or fresh installers.
	forbidden := []string{
		filepath.Join(chromeBase, "Cookies"),
		filepath.Join(roamingAppData, "Microsoft", "Cache"),
		recentMsi,
	}
	for _, p := range forbidden {
		if _, ok := found[p]; ok {
			t.Errorf("forbidden path %q must never be included in C-drive quick clean", p)
		}
	}
}
