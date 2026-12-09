package scanner

import (
	"os"
	"path/filepath"
	"runtime"
)

// SmartCheckupVirtualPath identifies the default Smart Checkup scan combining system/dev caches and key user folders.
const SmartCheckupVirtualPath = "@smart-checkup"

// SmartCheckupFolders returns existing user high-frequency folders to inspect during Smart Checkup.
func SmartCheckupFolders() []string {
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		return nil
	}

	candidates := []string{
		"Downloads",
		"Desktop",
		"Documents",
		"Pictures",
	}
	if runtime.GOOS == "windows" {
		candidates = append(candidates, "Videos")
	} else {
		candidates = append(candidates, "Movies")
	}

	seen := make(map[string]bool, len(candidates))
	out := make([]string, 0, len(candidates))
	for _, rel := range candidates {
		p := filepath.Clean(filepath.Join(home, rel))
		if seen[p] {
			continue
		}
		if fi, err := os.Stat(p); err == nil && fi.IsDir() {
			seen[p] = true
			out = append(out, p)
		}
	}
	return out
}
