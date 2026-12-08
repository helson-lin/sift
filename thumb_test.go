package main

import (
	"image"
	"image/color"
	"image/png"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestGetThumbnailValidAndEdgeCases(t *testing.T) {
	dir := t.TempDir()
	svc := &Sift{}

	// 1. Valid PNG image returns a JPEG data URI and caches it.
	imgPath := filepath.Join(dir, "sample.png")
	img := image.NewRGBA(image.Rect(0, 0, 120, 80))
	for y := 0; y < 80; y++ {
		for x := 0; x < 120; x++ {
			img.Set(x, y, color.RGBA{R: 40, G: 160, B: 120, A: 255})
		}
	}
	f, err := os.Create(imgPath)
	if err != nil {
		t.Fatal(err)
	}
	if err := png.Encode(f, img); err != nil {
		_ = f.Close()
		t.Fatal(err)
	}
	_ = f.Close()

	uri1 := svc.GetThumbnail(imgPath)
	if !strings.HasPrefix(uri1, "data:image/jpeg;base64,") {
		t.Fatalf("expected JPEG data URI, got %q", uri1)
	}
	uri2 := svc.GetThumbnail(imgPath)
	if uri2 != uri1 {
		t.Fatalf("expected cached thumbnail to match first result")
	}

	// 2. Non-image, missing, empty, and corrupted files return empty string gracefully.
	txtPath := filepath.Join(dir, "note.txt")
	_ = os.WriteFile(txtPath, []byte("plain text"), 0o644)

	emptyPng := filepath.Join(dir, "empty.png")
	_ = os.WriteFile(emptyPng, nil, 0o644)

	corruptPng := filepath.Join(dir, "corrupt.png")
	_ = os.WriteFile(corruptPng, []byte("not-a-real-png"), 0o644)

	for _, p := range []string{"", txtPath, filepath.Join(dir, "missing.png"), emptyPng, corruptPng} {
		if got := svc.GetThumbnail(p); got != "" {
			t.Errorf("GetThumbnail(%q) = %q, want empty string", p, got)
		}
	}
}
