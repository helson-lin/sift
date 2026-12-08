//go:build darwin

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
	res := fileTimes{
		Created:  mod,
		Modified: mod,
		Accessed: mod,
	}
	st, ok := info.Sys().(*syscall.Stat_t)
	if !ok || st == nil {
		return res
	}
	res.Dev = st.Dev
	res.Ino = st.Ino
	if st.Birthtimespec.Sec > 0 {
		birth := time.Unix(st.Birthtimespec.Sec, st.Birthtimespec.Nsec)
		if birth.Year() >= 1980 {
			res.Created = birth
		}
	}
	if st.Mtimespec.Sec > 0 {
		res.Modified = time.Unix(st.Mtimespec.Sec, st.Mtimespec.Nsec)
	}
	if st.Atimespec.Sec > 0 {
		atime := time.Unix(st.Atimespec.Sec, st.Atimespec.Nsec)
		if atime.Year() >= 1980 {
			res.Accessed = atime
		}
	}
	return res
}
