//go:build !darwin && !windows

package scanner

import "sift/internal/model"

// ListDisks returns a single root disk placeholder on non-macOS/non-Windows platforms.
func ListDisks() []model.DiskVolume {
	return []model.DiskVolume{
		{
			ID:         "system",
			Name:       "System",
			Path:       "/",
			ScanTarget: SmartCheckupVirtualPath,
			IsSystem:   true,
		},
	}
}
