package config

import (
	"os"
	"path/filepath"
	"runtime"
	"testing"

	"sift/internal/model"
)

func TestWatchConfigNormalizationAndLegacyMigration(t *testing.T) {
	tmp := t.TempDir()
	store := NewStore(tmp)

	// Simulate legacy config without Watch.Configured set
	legacy := model.AppConfig{
		Language: "en",
		Theme:    "dark",
		Watch: model.WatchConfig{
			Rules: []model.WatchRule{
				{Path: "/", Enabled: true}, // system protected -> stripped
				{Path: filepath.Join(tmp, "Inbox"), Enabled: true, Strategy: "invalid", Mode: "bad", DelaySeconds: 1},
				{Path: filepath.Join(tmp, "Inbox"), Enabled: false}, // duplicate -> stripped
				{Path: filepath.Join(tmp, "Projects"), Enabled: true, Strategy: "hybrid", Mode: "notify", DelaySeconds: 999},
			},
		},
	}

	saved, err := store.Save(legacy)
	if err != nil {
		t.Fatalf("Save failed: %v", err)
	}
	if !saved.Watch.Configured || !saved.Watch.CloseToTray || !saved.Watch.Notify {
		t.Fatalf("expected legacy migration defaults CloseToTray=true and Notify=true, got %+v", saved.Watch)
	}
	if len(saved.Watch.Rules) != 2 {
		t.Fatalf("expected 2 normalized watch rules, got %d (%+v)", len(saved.Watch.Rules), saved.Watch.Rules)
	}
	r0 := saved.Watch.Rules[0]
	if r0.ID == "" || r0.Strategy != "by_type" || r0.Mode != "auto" || r0.DelaySeconds != 2 {
		t.Fatalf("unexpected normalized first rule: %+v", r0)
	}
	r1 := saved.Watch.Rules[1]
	if r1.Strategy != "hybrid" || r1.Mode != "notify" || r1.DelaySeconds != 300 {
		t.Fatalf("unexpected normalized second rule: %+v", r1)
	}
}

func TestMacVolumesAndBootVolumeProtection(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("macOS/Unix volume path rules")
	}

	whitelist := []string{"/Volumes/ExternalDisk/Downloads/Keep"}
	m := NewProtectionMatcher(whitelist)

	// Volume roots and macOS volume metadata remain protected
	for _, protectedPath := range []string{
		"/",
		"/System",
		"/Library",
		"/Volumes",
		"/Volumes/ExternalDisk",
		"/Volumes/ExternalDisk/.Trashes",
		"/Volumes/ExternalDisk/.Spotlight-V100/Store",
		"/Volumes/ExternalDisk/Downloads/Keep",
		"/Volumes/ExternalDisk/Downloads/Keep/sub/file.pdf",
	} {
		if ok, _ := m.Check(protectedPath); !ok {
			t.Fatalf("expected %s to be protected", protectedPath)
		}
	}

	if home, err := os.UserHomeDir(); err == nil && home != "" {
		if ok, _ := m.Check(home); !ok {
			t.Fatalf("expected home dir %s to be protected", home)
		}
		if ok, _ := m.Check(filepath.Join(home, ".ssh")); !ok {
			t.Fatalf("expected credentials dir under home to be protected")
		}
	}

	// Subfolders on external volumes are NOT protected
	for _, allowedPath := range []string{
		"/Volumes/ExternalDisk/Downloads",
		"/Volumes/ExternalDisk/Downloads/Other",
		"/Volumes/Oimi/project/inbox",
	} {
		if ok, note := m.Check(allowedPath); ok {
			t.Fatalf("expected %s to be allowed, got protected (%s)", allowedPath, note)
		}
	}

	// Boot volume symlink prefix remapping still blocks system & home roots via /Volumes/<BootVol>/...
	m.bootVolumePrefixes = []string{"/Volumes/Macintosh HD/"}
	for _, protectedBootPath := range []string{
		"/Volumes/Macintosh HD/System/Library",
		"/Volumes/Macintosh HD/etc/hosts",
	} {
		if ok, _ := m.Check(protectedBootPath); !ok {
			t.Fatalf("expected boot-volume remapped path %s to be protected", protectedBootPath)
		}
	}
	if ok, note := m.Check("/Volumes/Macintosh HD/tmp/inbox"); ok {
		t.Fatalf("expected non-system boot-volume subfolder to be allowed, got %s", note)
	}
}

func TestWindowsVolumeMetadataProtection(t *testing.T) {
	for _, protected := range []string{
		`D:\$Recycle.Bin`,
		`D:\$RECYCLE.BIN\S-1-5-21`,
		`E:\System Volume Information\tracking.log`,
		`C:\Recovery`,
	} {
		if !isWindowsVolumeMetadataPath(protected) {
			t.Fatalf("expected %s to be recognized as Windows volume metadata", protected)
		}
	}
	for _, allowed := range []string{
		`D:\Projects\app`,
		`E:\Downloads\file.zip`,
		`C:\`,
	} {
		if isWindowsVolumeMetadataPath(allowed) {
			t.Fatalf("expected %s NOT to be treated as Windows volume metadata", allowed)
		}
	}
}

func TestRootPathsProtected(t *testing.T) {
	m := NewProtectionMatcher(nil)
	for _, rootPath := range []string{"", "/", `\`, ".", `C:\`, `C:/`, `D:\`} {
		if ok, _ := m.Check(rootPath); !ok {
			t.Fatalf("expected root path %q to be protected", rootPath)
		}
	}
}
