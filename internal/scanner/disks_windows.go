//go:build windows

package scanner

import (
	"fmt"
	"os"
	"strings"
	"syscall"
	"unsafe"

	"sift/internal/model"
)

const (
	driveRemovable = 2
	driveFixed     = 3
)

var (
	kernel32DLL              = syscall.NewLazyDLL("kernel32.dll")
	procGetLogicalDrives     = kernel32DLL.NewProc("GetLogicalDrives")
	procGetDriveTypeW        = kernel32DLL.NewProc("GetDriveTypeW")
	procGetDiskFreeSpaceExW  = kernel32DLL.NewProc("GetDiskFreeSpaceExW")
	procGetVolumeInformation = kernel32DLL.NewProc("GetVolumeInformationW")
)

// ListDisks returns fixed and removable Windows drives, placing SystemDrive first for Smart Checkup.
func ListDisks() []model.DiskVolume {
	mask, _, _ := procGetLogicalDrives.Call()
	if mask == 0 {
		return nil
	}

	sysDrive := strings.ToUpper(strings.TrimSpace(os.Getenv("SystemDrive")))
	if sysDrive == "" {
		sysDrive = "C:"
	}

	var sysDisks []model.DiskVolume
	var otherDisks []model.DiskVolume

	for i := 0; i < 26; i++ {
		if mask&(1<<uint(i)) == 0 {
			continue
		}
		letter := byte('A' + i)
		drive := fmt.Sprintf("%c:", letter)
		root := drive + `\`
		rootPtr, err := syscall.UTF16PtrFromString(root)
		if err != nil {
			continue
		}

		dt, _, _ := procGetDriveTypeW.Call(uintptr(unsafe.Pointer(rootPtr)))
		if dt != driveFixed && dt != driveRemovable {
			continue
		}

		var availBytes, totalBytes, freeBytes uint64
		r, _, _ := procGetDiskFreeSpaceExW.Call(
			uintptr(unsafe.Pointer(rootPtr)),
			uintptr(unsafe.Pointer(&availBytes)),
			uintptr(unsafe.Pointer(&totalBytes)),
			uintptr(unsafe.Pointer(&freeBytes)),
		)
		if r == 0 || totalBytes == 0 {
			continue
		}

		var labelBuf [261]uint16
		var label string
		volOk, _, _ := procGetVolumeInformation.Call(
			uintptr(unsafe.Pointer(rootPtr)),
			uintptr(unsafe.Pointer(&labelBuf[0])),
			uintptr(len(labelBuf)),
			0, 0, 0, 0, 0,
		)
		if volOk != 0 {
			label = strings.TrimSpace(syscall.UTF16ToString(labelBuf[:]))
		}
		displayName := drive
		if label != "" {
			displayName = fmt.Sprintf("%s (%s)", label, drive)
		}

		freeSigned := int64(availBytes)
		totalSigned := int64(totalBytes)
		if freeSigned > totalSigned {
			freeSigned = totalSigned
		}
		usedSigned := totalSigned - freeSigned
		usedPct := float64(usedSigned) * 100 / float64(totalSigned)

		isSys := drive == sysDrive
		vol := model.DiskVolume{
			ID:         strings.ToLower(fmt.Sprintf("drive-%c", letter)),
			Name:       displayName,
			Path:       root,
			ScanTarget: root,
			IsSystem:   isSys,
			TotalBytes: totalSigned,
			UsedBytes:  usedSigned,
			FreeBytes:  freeSigned,
			UsedPct:    usedPct,
		}
		if isSys {
			vol.ID = "system"
			vol.ScanTarget = SmartCheckupVirtualPath
			sysDisks = append(sysDisks, vol)
		} else {
			otherDisks = append(otherDisks, vol)
		}
	}

	return append(sysDisks, otherDisks...)
}
