package main

import (
	"bytes"
	"encoding/base64"
	"image"
	_ "image/gif"
	"image/jpeg"
	_ "image/png"
	"os"
	"path/filepath"
	"strings"
	"sync"

	"golang.org/x/image/draw"
)

var (
	thumbCacheMu sync.RWMutex
	thumbCache   = make(map[string]string, 256)
)

// GetThumbnail generates a tiny 64x64 JPEG data URI for supported image files (cached in memory).
func (d *Sift) GetThumbnail(path string) string {
	if path == "" {
		return ""
	}
	ext := strings.ToLower(filepath.Ext(path))
	if ext != ".png" && ext != ".jpg" && ext != ".jpeg" && ext != ".gif" {
		return ""
	}

	thumbCacheMu.RLock()
	if cached, ok := thumbCache[path]; ok {
		thumbCacheMu.RUnlock()
		return cached
	}
	thumbCacheMu.RUnlock()

	info, err := os.Stat(path)
	if err != nil || info.IsDir() || info.Size() == 0 || info.Size() > 20*1024*1024 {
		return ""
	}

	f, err := os.Open(path)
	if err != nil {
		return ""
	}
	defer f.Close()

	src, _, err := image.Decode(f)
	if err != nil {
		return ""
	}

	sb := src.Bounds()
	sw, sh := sb.Dx(), sb.Dy()
	if sw <= 0 || sh <= 0 {
		return ""
	}

	const target = 64
	// Center-crop square for crisp icon thumbnail
	cropSize := sw
	if sh < cropSize {
		cropSize = sh
	}
	cx := sb.Min.X + (sw-cropSize)/2
	cy := sb.Min.Y + (sh-cropSize)/2
	srcRect := image.Rect(cx, cy, cx+cropSize, cy+cropSize)

	dst := image.NewRGBA(image.Rect(0, 0, target, target))
	draw.ApproxBiLinear.Scale(dst, dst.Bounds(), src, srcRect, draw.Over, nil)

	var buf bytes.Buffer
	if err := jpeg.Encode(&buf, dst, &jpeg.Options{Quality: 78}); err != nil {
		return ""
	}

	uri := "data:image/jpeg;base64," + base64.StdEncoding.EncodeToString(buf.Bytes())

	thumbCacheMu.Lock()
	if len(thumbCache) > 500 {
		clear(thumbCache)
	}
	thumbCache[path] = uri
	thumbCacheMu.Unlock()
	return uri
}
