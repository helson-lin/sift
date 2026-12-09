//go:build darwin

package scanner

import (
	"os"
	"path/filepath"
	"sort"
	"strings"
	"syscall"

	"sift/internal/model"
)

const (
	// Darwin sys/mount.h flags on syscall.Statfs_t.Flags.
	mntReadOnly   uint32 = 0x00000001 // MNT_RDONLY: read-only (mounted .dmg, sealed system snapshot)
	mntQuarantine uint32 = 0x00000400 // MNT_QUARANTINE: downloaded/quarantined image
	mntLocal      uint32 = 0x00001000 // MNT_LOCAL: local storage
	mntDontBrowse uint32 = 0x00100000 // MNT_DONTBROWSE: hidden system/APFS mounts (nobrowse)
)

var skippedMacVolumes = map[string]bool{
	"recovery": true,
	"preboot":  true,
	"vm":       true,
	"update":   true,
}

var skippedMacFSTypes = map[string]bool{
	"cd9660": true,
	"udf":    true,
	"autofs": true,
	"devfs":  true,
	"nullfs": true,
	"smbfs":  true,
	"afpfs":  true,
	"webdav": true,
	"nfs":    true,
}

func cStringInt8(buf []int8) string {
	b := make([]byte, 0, len(buf))
	for _, c := range buf {
		if c == 0 {
			break
		}
		b = append(b, byte(c))
	}
	return string(b)
}

func shouldIncludeDarwinVolume(name string, flags uint32, fsType string) bool {
	if name == "" || strings.HasPrefix(name, ".") || skippedMacVolumes[strings.ToLower(name)] {
		return false
	}
	if flags&mntLocal == 0 {
		return false
	}
	if flags&(mntReadOnly|mntDontBrowse|mntQuarantine) != 0 {
		return false
	}
	if skippedMacFSTypes[strings.ToLower(strings.TrimSpace(fsType))] {
		return false
	}
	return true
}

func detectBootVolumeName() string {
	entries, err := os.ReadDir("/Volumes")
	if err == nil {
		for _, de := range entries {
			if de.Type()&os.ModeSymlink == 0 {
				continue
			}
			full := filepath.Join("/Volumes", de.Name())
			if dest, rerr := os.Readlink(full); rerr == nil && filepath.Clean(dest) == "/" {
				return de.Name()
			}
		}
	}
	return "Macintosh HD"
}

func statfsVolume(path string) (totalBytes, usedBytes, freeBytes int64, usedPct float64, fsid [2]int32, flags uint32, fsType string, ok bool) {
	var st syscall.Statfs_t
	if err := syscall.Statfs(path, &st); err != nil || st.Blocks == 0 || st.Bsize <= 0 {
		return 0, 0, 0, 0, fsid, 0, "", false
	}
	bsize := int64(st.Bsize)
	total := int64(st.Blocks) * bsize
	free := int64(st.Bavail) * bsize
	if free > total {
		free = total
	}
	used := total - free
	pct := float64(used) * 100 / float64(total)
	return total, used, free, pct, st.Fsid.Val, st.Flags, cStringInt8(st.Fstypename[:]), true
}

// ListDisks returns the macOS system volume (mapped to Smart Checkup) followed by mounted external/secondary volumes.
func ListDisks() []model.DiskVolume {
	var out []model.DiskVolume
	seenFS := make(map[[2]int32]bool)

	if total, used, free, pct, fsid, _, _, ok := statfsVolume("/"); ok {
		seenFS[fsid] = true
		out = append(out, model.DiskVolume{
			ID:         "system",
			Name:       detectBootVolumeName(),
			Path:       "/",
			ScanTarget: SmartCheckupVirtualPath,
			IsSystem:   true,
			TotalBytes: total,
			UsedBytes:  used,
			FreeBytes:  free,
			UsedPct:    pct,
		})
	}

	entries, err := os.ReadDir("/Volumes")
	if err != nil {
		return out
	}

	var extras []model.DiskVolume
	for _, de := range entries {
		name := de.Name()
		if strings.HasPrefix(name, ".") || skippedMacVolumes[strings.ToLower(name)] {
			continue
		}
		if de.Type()&os.ModeSymlink != 0 {
			continue
		}
		if !de.IsDir() {
			continue
		}
		mountPath := filepath.Join("/Volumes", name)
		total, used, free, pct, fsid, flags, fsType, ok := statfsVolume(mountPath)
		if !ok || seenFS[fsid] || !shouldIncludeDarwinVolume(name, flags, fsType) {
			continue
		}
		seenFS[fsid] = true
		extras = append(extras, model.DiskVolume{
			ID:         "vol-" + strings.ToLower(name),
			Name:       name,
			Path:       mountPath,
			ScanTarget: mountPath,
			IsSystem:   false,
			TotalBytes: total,
			UsedBytes:  used,
			FreeBytes:  free,
			UsedPct:    pct,
		})
	}

	sort.Slice(extras, func(i, j int) bool {
		return strings.ToLower(extras[i].Name) < strings.ToLower(extras[j].Name)
	})
	return append(out, extras...)
}
