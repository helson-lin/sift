package analyzer

import (
	"context"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"sift/internal/config"
	"sift/internal/model"
	"sift/internal/scanner"
)

// RunSmartCheckup combines curated system/developer cache scanning with high-frequency user folders
// into a single streaming report under SmartCheckupVirtualPath ("@smart-checkup").
func RunSmartCheckup(
	ctx context.Context,
	cfg model.AppConfig,
	folders []string,
	onProgress scanner.ProgressFn,
	onPartial scanner.PartialReportFn,
) (model.ScanReport, error) {
	start := time.Now()
	builder := NewBuilder(scanner.SmartCheckupVirtualPath, start, cfg)

	var (
		mu               sync.Mutex
		lastPartialNano  atomic.Int64
		dirty            atomic.Bool
		baseFiles        int
		baseDirs         int
		baseBytes        int64
		curFiles         int
		curDirs          int
		curBytes         int64
		protectedSkipped int
		folderBreakdown  []model.FolderSizeItem
		typeTotals       = make(map[string]*model.TypeSizeItem)
		dupGroups        []model.DuplicateGroup
		scanErrors       []string
	)

	makeMetaLocked := func() SnapshotMeta {
		typeList := make([]model.TypeSizeItem, 0, len(typeTotals))
		var totalTyped int64
		for _, t := range typeTotals {
			totalTyped += t.Size
		}
		for _, t := range typeTotals {
			item := *t
			if totalTyped > 0 {
				item.Percent = float64(item.Size) * 100 / float64(totalTyped)
			}
			typeList = append(typeList, item)
		}
		sort.Slice(typeList, func(i, j int) bool {
			return typeList[i].Size > typeList[j].Size
		})
		fb := append([]model.FolderSizeItem{}, folderBreakdown...)
		sort.Slice(fb, func(i, j int) bool {
			return fb[i].Size > fb[j].Size
		})
		return SnapshotMeta{
			TotalFiles:            baseFiles + curFiles,
			TotalDirs:             baseDirs + curDirs,
			TotalSize:             baseBytes + curBytes,
			ProtectedSkippedCount: protectedSkipped,
			Duration:              time.Since(start),
			FolderBreakdown:       fb,
			TypeBreakdown:         typeList,
			DuplicateGroups:       append([]model.DuplicateGroup{}, dupGroups...),
			Errors:                append([]string{}, scanErrors...),
		}
	}

	emitPartial := func(force bool) {
		if onPartial == nil || ctx.Err() != nil {
			return
		}
		if !force && !dirty.Load() {
			return
		}
		nowNano := time.Now().UnixNano()
		if !force {
			prev := lastPartialNano.Load()
			if prev != 0 && nowNano-prev < int64(400*time.Millisecond) {
				return
			}
			if prev == 0 && nowNano-start.UnixNano() < int64(150*time.Millisecond) {
				return
			}
			if !lastPartialNano.CompareAndSwap(prev, nowNano) {
				return
			}
		} else {
			lastPartialNano.Store(nowNano)
		}

		mu.Lock()
		snap := builder.Snapshot(makeMetaLocked())
		mu.Unlock()
		dirty.Store(false)
		onPartial(snap)
	}

	// Phase 1: Curated system / app / developer cache targets
	cacheReport, err := scanner.ScanSystemCachesStream(ctx, cfg, func(p model.ScanProgress) {
		if onProgress != nil {
			onProgress(p)
		}
	}, func(partial model.ScanReport) {
		mu.Lock()
		curFiles = partial.Summary.TotalFiles
		curDirs = partial.Summary.TotalDirs
		curBytes = partial.Summary.TotalSize
		for _, c := range partial.JunkCandidates {
			builder.AddExternalCandidate(c)
		}
		for _, e := range partial.LargestFiles {
			builder.AddExternalLarge(e)
		}
		mu.Unlock()
		dirty.Store(true)
		emitPartial(false)
	})
	if err != nil {
		return model.ScanReport{}, err
	}

	mu.Lock()
	baseFiles += cacheReport.Summary.TotalFiles
	baseDirs += cacheReport.Summary.TotalDirs
	baseBytes += cacheReport.Summary.TotalSize
	curFiles, curDirs, curBytes = 0, 0, 0
	protectedSkipped += cacheReport.Summary.ProtectedSkippedCount
	for _, c := range cacheReport.JunkCandidates {
		builder.AddExternalCandidate(c)
	}
	for _, e := range cacheReport.LargestFiles {
		builder.AddExternalLarge(e)
	}
	if len(cacheReport.JunkCandidates) > 0 {
		folderBreakdown = append(folderBreakdown, model.FolderSizeItem{
			Name:      "Caches & Dev",
			Path:      scanner.SystemCachesVirtualPath,
			Size:      cacheReport.Summary.TotalSize,
			FileCount: cacheReport.Summary.TotalFiles,
			IsDir:     true,
		})
	}
	scanErrors = append(scanErrors, cacheReport.Errors...)
	mu.Unlock()
	dirty.Store(true)
	emitPartial(true)

	// Phase 2: High-frequency user folders
	for _, rawFolder := range folders {
		if ctx.Err() != nil {
			return model.ScanReport{}, ctx.Err()
		}
		cleanFolder := filepath.Clean(strings.TrimSpace(rawFolder))
		if cleanFolder == "" {
			continue
		}
		if protected, _ := config.IsPathProtected(cleanFolder, cfg.Whitelist); protected {
			continue
		}
		fi, statErr := os.Stat(cleanFolder)
		if statErr != nil || !fi.IsDir() {
			continue
		}

		prefix := filepath.Base(cleanFolder)
		prefixRel := func(rel string) string {
			if rel == "" || rel == "." {
				return prefix
			}
			return prefix + "/" + filepath.ToSlash(rel)
		}

		res, scanErr := scanner.ScanStream(ctx, cleanFolder, cfg, func(p model.ScanProgress) {
			mu.Lock()
			curFiles = p.ScannedFiles
			curDirs = p.ScannedDirs
			curBytes = p.TotalBytes
			snapFiles := baseFiles + curFiles
			snapDirs := baseDirs + curDirs
			snapBytes := baseBytes + curBytes
			mu.Unlock()

			if onProgress != nil {
				onProgress(model.ScanProgress{
					Stage:        p.Stage,
					ScannedFiles: snapFiles,
					ScannedDirs:  snapDirs,
					TotalBytes:   snapBytes,
					CurrentPath:  p.CurrentPath,
				})
			}
			emitPartial(false)
		}, func(entries []model.FileEntry, emptyDirs []model.FileEntry) {
			prefEntries := make([]model.FileEntry, len(entries))
			for i, e := range entries {
				e.RelPath = prefixRel(e.RelPath)
				prefEntries[i] = e
			}
			prefEmpty := make([]model.FileEntry, len(emptyDirs))
			for i, d := range emptyDirs {
				d.RelPath = prefixRel(d.RelPath)
				prefEmpty[i] = d
			}
			mu.Lock()
			builder.AddEntries(prefEntries)
			builder.AddEmptyDirs(prefEmpty)
			mu.Unlock()
			dirty.Store(true)
		})

		if scanErr != nil {
			if ctx.Err() != nil {
				return model.ScanReport{}, ctx.Err()
			}
			mu.Lock()
			scanErrors = append(scanErrors, scanErr.Error())
			curFiles, curDirs, curBytes = 0, 0, 0
			mu.Unlock()
			continue
		}

		entryByPath := make(map[string]model.FileEntry, len(res.Entries))
		for _, e := range res.Entries {
			e.RelPath = prefixRel(e.RelPath)
			entryByPath[e.Path] = e
		}
		prefDups := make([]model.DuplicateGroup, 0, len(res.DuplicateGroups))
		for _, dg := range res.DuplicateGroups {
			files := make([]model.DuplicateFileItem, len(dg.Files))
			for i, f := range dg.Files {
				f.RelPath = prefixRel(f.RelPath)
				files[i] = f
			}
			dg.Files = files
			prefDups = append(prefDups, dg)
		}

		mu.Lock()
		baseFiles += res.TotalFiles
		baseDirs += res.TotalDirs
		baseBytes += res.TotalSize
		curFiles, curDirs, curBytes = 0, 0, 0
		protectedSkipped += res.ProtectedSkippedCount
		builder.AddDuplicates(prefDups, entryByPath)
		dupGroups = append(dupGroups, prefDups...)
		folderBreakdown = append(folderBreakdown, model.FolderSizeItem{
			Name:      prefix,
			Path:      cleanFolder,
			Size:      res.TotalSize,
			FileCount: res.TotalFiles,
			IsDir:     true,
		})
		for _, ti := range res.TypeBreakdown {
			curTi, ok := typeTotals[ti.Category]
			if !ok {
				copyTi := ti
				copyTi.Percent = 0
				typeTotals[ti.Category] = &copyTi
			} else {
				curTi.Size += ti.Size
				curTi.Count += ti.Count
			}
		}
		scanErrors = append(scanErrors, res.Errors...)
		mu.Unlock()
		dirty.Store(true)
		emitPartial(true)
	}

	mu.Lock()
	finalMeta := makeMetaLocked()
	finalReport := builder.Snapshot(finalMeta)
	mu.Unlock()
	return finalReport, nil
}
