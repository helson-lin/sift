//go:build !darwin && !windows

package scanner

import (
	"io/fs"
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
	return fileTimes{
		Created:  mod,
		Modified: mod,
		Accessed: mod,
	}
}
