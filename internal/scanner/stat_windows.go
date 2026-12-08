//go:build windows

package scanner

import (
	"io/fs"
	"syscall"
	"time"
)

type fileTimes struct {
	Created  time.Time
	Modified time.Time
	Accessed time.Time
	Dev      int32
	Ino      uint64
}

func extractTimes(info fs.FileInfo) fileTimes {
	mod := info.ModTime()
	ft := fileTimes{
		Created:  mod,
		Modified: mod,
		Accessed: mod,
	}
	if data, ok := info.Sys().(*syscall.Win32FileAttributeData); ok && data != nil {
		if ns := data.CreationTime.Nanoseconds(); ns > 0 {
			ft.Created = time.Unix(0, ns)
		}
		if ns := data.LastWriteTime.Nanoseconds(); ns > 0 {
			ft.Modified = time.Unix(0, ns)
		}
		if ns := data.LastAccessTime.Nanoseconds(); ns > 0 {
			ft.Accessed = time.Unix(0, ns)
		}
	}
	return ft
}
