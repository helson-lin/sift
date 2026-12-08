package config

import (
	"os"
	"path/filepath"
	"testing"

	"sift/internal/model"
)

func TestRecentFoldersPersistenceAndCap(t *testing.T) {
	dir := t.TempDir()
	store := NewStore(dir)

	paths := []string{
		filepath.Join(dir, "one"),
		filepath.Join(dir, "two"),
		filepath.Join(dir, "three"),
		filepath.Join(dir, "four"),
		filepath.Join(dir, "five"),
		filepath.Join(dir, "six"),
	}

	for _, p := range paths {
		if _, err := store.AddRecentFolder(p); err != nil {
			t.Fatalf("AddRecentFolder(%q) failed: %v", p, err)
		}
	}

	// Re-adding an existing folder moves it to the front without duplicating.
	cfg, err := store.AddRecentFolder(paths[2])
	if err != nil {
		t.Fatalf("re-add failed: %v", err)
	}
	if len(cfg.RecentFolders) != 5 {
		t.Fatalf("expected 5 recent folders, got %d: %v", len(cfg.RecentFolders), cfg.RecentFolders)
	}
	if cfg.RecentFolders[0] != paths[2] || cfg.RecentFolders[1] != paths[5] {
		t.Fatalf("unexpected order: %v", cfg.RecentFolders)
	}

	// Reload from disk to verify persistence.
	reloaded := NewStore(dir).Get()
	if len(reloaded.RecentFolders) != 5 || reloaded.RecentFolders[0] != paths[2] {
		t.Fatalf("reloaded recent folders mismatch: %v", reloaded.RecentFolders)
	}
}

func TestConfigNormalizationAndWhitelistPersistence(t *testing.T) {
	dir := t.TempDir()
	store := NewStore(dir)

	wlA := filepath.Join(dir, "keep-a")
	wlB := filepath.Join(dir, "keep-b")

	saved, err := store.Save(model.AppConfig{
		Language: "zh_hans",
		Theme:    "invalid-theme",
		Whitelist: []string{
			"  " + wlA + " ",
			wlA + string(filepath.Separator) + ".",
			"",
			wlB,
		},
		Rules: model.RuleConfig{
			InstallerAgeDays:      0,
			StaleFileDays:         -5,
			BuildArtifactIdleDays: 0,
			OldScreenshotDays:     0,
			LargeFileMB:           -1,
			DuplicateMinKB:        0,
			IncludeHidden:         true,
		},
	})
	if err != nil {
		t.Fatalf("Save failed: %v", err)
	}

	def := DefaultConfig()
	if saved.Language != "zh-CN" {
		t.Fatalf("expected language zh-CN, got %q", saved.Language)
	}
	if saved.Theme != def.Theme {
		t.Fatalf("expected default theme %q, got %q", def.Theme, saved.Theme)
	}
	if saved.Rules.InstallerAgeDays != def.Rules.InstallerAgeDays ||
		saved.Rules.StaleFileDays != def.Rules.StaleFileDays ||
		saved.Rules.LargeFileMB != def.Rules.LargeFileMB ||
		saved.Rules.DuplicateMinKB != def.Rules.DuplicateMinKB ||
		!saved.Rules.IncludeHidden {
		t.Fatalf("unexpected normalized rules: %+v", saved.Rules)
	}
	if len(saved.Whitelist) != 2 || saved.Whitelist[0] != wlA || saved.Whitelist[1] != wlB {
		t.Fatalf("expected deduplicated whitelist [%q %q], got %v", wlA, wlB, saved.Whitelist)
	}

	afterRemove, err := store.RemoveWhitelist(wlA)
	if err != nil {
		t.Fatalf("RemoveWhitelist failed: %v", err)
	}
	if len(afterRemove.Whitelist) != 1 || afterRemove.Whitelist[0] != wlB {
		t.Fatalf("expected only %q left, got %v", wlB, afterRemove.Whitelist)
	}
}

func TestLanguageNormalizationVariants(t *testing.T) {
	cases := map[string]string{
		"":        "system",
		"auto":    "system",
		"en":      "en",
		"zh_CN":   "zh-CN",
		"zh-Hant": "zh-TW",
		"zh-hk":   "zh-TW",
		"ja_JP":   "ja",
		"ko-KR":   "ko",
		"de-AT":   "de",
		"fr_CA":   "fr",
		"es-MX":   "es",
		"bad/tag": "system",
	}
	for input, want := range cases {
		if got := normalizeLanguage(input); got != want {
			t.Errorf("normalizeLanguage(%q) = %q, want %q", input, got, want)
		}
	}
}

func TestProtectionMatcherSegmentBoundaries(t *testing.T) {
	base := t.TempDir()
	protectedDir := filepath.Join(base, "vault")
	siblingWithSamePrefix := filepath.Join(base, "vault-extra", "file.txt")
	childInsideProtected := filepath.Join(protectedDir, "nested", "secret.txt")

	matcher := NewProtectionMatcher([]string{protectedDir})

	if ok, _ := matcher.Check("/"); !ok {
		t.Fatalf("expected root / to be protected")
	}
	if ok, _ := matcher.Check("/System/Library/CoreServices"); !ok {
		t.Fatalf("expected /System child to be protected")
	}
	if home, err := os.UserHomeDir(); err == nil && home != "" {
		if ok, _ := matcher.Check(filepath.Clean(home)); !ok {
			t.Fatalf("expected user home directory %q to be protected", home)
		}
		if ok, _ := matcher.Check(filepath.Join(home, ".ssh", "id_ed25519")); !ok {
			t.Fatalf("expected ~/.ssh file to be protected")
		}
	}
	if ok, _ := matcher.Check(protectedDir); !ok {
		t.Fatalf("expected whitelisted dir to be protected")
	}
	if ok, _ := matcher.Check(childInsideProtected); !ok {
		t.Fatalf("expected child of whitelisted dir to be protected")
	}
	if ok, note := matcher.Check(siblingWithSamePrefix); ok {
		t.Fatalf("sibling with shared string prefix must NOT be protected, got note=%q", note)
	}
	if ok, _ := matcher.Check(`C:\`); !ok {
		t.Fatalf(`expected Windows drive root C:\ to be protected`)
	}
	if ok, _ := matcher.Check(`d:\`); !ok {
		t.Fatalf(`expected lowercase Windows drive root d:\ to be protected`)
	}
}
