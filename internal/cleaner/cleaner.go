package cleaner

import (
	"context"
	"fmt"
	"os"
	"path/filepath"

	"sift/internal/config"
	"sift/internal/model"
	"sift/internal/scanner"
)

// TrashFunc moves a single path to the OS Trash (never permanent deletion).
type TrashFunc func(path string) error

// ProgressFn receives live progress updates during a batch trash operation.
type ProgressFn func(done, total int, current string)

// Service safely validates and moves items to macOS Trash.
type Service struct {
	trashFn TrashFunc
}

// New creates a cleaner Service using the supplied OS trash function.
func New(trashFn TrashFunc) *Service {
	return &Service{trashFn: trashFn}
}

// Preview validates paths against whitelist/system guardrails in O(N) without slow recursive dir walks.
func (s *Service) Preview(paths []string, cfg model.AppConfig) model.CleanupPreview {
	seen := make(map[string]bool, len(paths))
	items := make([]model.CleanupPreviewItem, 0, len(paths))
	matcher := config.NewProtectionMatcher(cfg.Whitelist)
	var allowedCount, blockedCount int
	var totalSize int64

	for _, raw := range paths {
		if raw == "" {
			continue
		}
		p := filepath.Clean(raw)
		if seen[p] {
			continue
		}
		seen[p] = true

		info, err := os.Lstat(p)
		if err != nil {
			blockedCount++
			items = append(items, model.CleanupPreviewItem{
				Path:      p,
				Name:      filepath.Base(p),
				Blocked:   true,
				BlockNote: "File not found or inaccessible",
			})
			continue
		}

		size := fastItemSize(p, info, false)
		if protected, note := matcher.Check(p); protected {
			blockedCount++
			items = append(items, model.CleanupPreviewItem{
				Path:      p,
				Name:      info.Name(),
				Size:      size,
				IsDir:     info.IsDir(),
				Blocked:   true,
				BlockNote: note,
			})
			continue
		}

		allowedCount++
		totalSize += size
		items = append(items, model.CleanupPreviewItem{
			Path:    p,
			Name:    info.Name(),
			Size:    size,
			IsDir:   info.IsDir(),
			Blocked: false,
		})
	}

	return model.CleanupPreview{
		TotalCount:   len(items),
		AllowedCount: allowedCount,
		BlockedCount: blockedCount,
		TotalSize:    totalSize,
		Items:        items,
	}
}

// MoveToTrash moves all allowed items to macOS Trash (never permanently deletes).
func (s *Service) MoveToTrash(paths []string, cfg model.AppConfig) (model.TrashBatchResult, error) {
	return s.MoveToTrashContext(context.Background(), paths, cfg, nil)
}

// MoveToTrashContext supports cancellation and per-item progress updates for large batches.
func (s *Service) MoveToTrashContext(ctx context.Context, paths []string, cfg model.AppConfig, onProgress ProgressFn) (model.TrashBatchResult, error) {
	if s.trashFn == nil {
		return model.TrashBatchResult{}, fmt.Errorf("OS trash handler is not configured")
	}

	seen := make(map[string]bool, len(paths))
	unique := make([]string, 0, len(paths))
	for _, raw := range paths {
		if raw == "" {
			continue
		}
		p := filepath.Clean(raw)
		if !seen[p] {
			seen[p] = true
			unique = append(unique, p)
		}
	}

	res := model.TrashBatchResult{
		Results: make([]model.TrashItemResult, 0, len(unique)),
	}
	matcher := config.NewProtectionMatcher(cfg.Whitelist)
	total := len(unique)

	for idx, p := range unique {
		select {
		case <-ctx.Done():
			return res, ctx.Err()
		default:
		}

		if onProgress != nil {
			onProgress(idx, total, filepath.Base(p))
		}

		if protected, note := matcher.Check(p); protected {
			res.FailedCount++
			res.Results = append(res.Results, model.TrashItemResult{
				Path:    p,
				Success: false,
				Error:   note,
			})
			continue
		}

		info, err := os.Lstat(p)
		if err != nil {
			res.FailedCount++
			res.Results = append(res.Results, model.TrashItemResult{
				Path:    p,
				Success: false,
				Error:   fmt.Sprintf("File not found: %v", err),
			})
			continue
		}
		size := fastItemSize(p, info, true)

		if err := s.trashFn(p); err != nil {
			res.FailedCount++
			res.Results = append(res.Results, model.TrashItemResult{
				Path:    p,
				Size:    size,
				Success: false,
				Error:   fmt.Sprintf("Move to Trash failed: %v", err),
			})
			continue
		}

		res.TrashedCount++
		res.ReclaimedBytes += size
		res.Results = append(res.Results, model.TrashItemResult{
			Path:    p,
			Size:    size,
			Success: true,
		})
	}

	if onProgress != nil {
		onProgress(total, total, "")
	}
	return res, nil
}

// fastItemSize returns O(1) size using Lstat + scanner's dirSizeCache, avoiding slow WalkDir during preview/trash.
func fastItemSize(path string, info os.FileInfo, allowWalkFallback bool) int64 {
	if !info.IsDir() {
		return info.Size()
	}
	if cached, ok := scanner.LookupCachedDirSize(path, info.ModTime()); ok {
		return cached
	}
	if !allowWalkFallback {
		return 0
	}
	return itemSize(path, info)
}

func itemSize(path string, info os.FileInfo) int64 {
	if !info.IsDir() {
		return info.Size()
	}
	var total int64
	_ = filepath.WalkDir(path, func(p string, d os.DirEntry, err error) error {
		if err != nil || d.IsDir() || d.Type()&os.ModeSymlink != 0 {
			return nil
		}
		if fi, err := d.Info(); err == nil {
			total += fi.Size()
		}
		return nil
	})
	return total
}
