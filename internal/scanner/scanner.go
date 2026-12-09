package scanner

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"io"
	"math"
	"os"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"sift/internal/config"
	"sift/internal/model"
)

// Result holds raw scan outputs ready for the junk analyzer.
type Result struct {
	RootPath              string
	ScannedAt             time.Time
	Duration              time.Duration
	TotalFiles            int
	TotalDirs             int
	TotalSize             int64
	ProtectedSkippedCount int
	Entries               []model.FileEntry
	EmptyDirs             []model.FileEntry
	FolderBreakdown       []model.FolderSizeItem
	TypeBreakdown         []model.TypeSizeItem
	DuplicateGroups       []model.DuplicateGroup
	Errors                []string
}

// ProgressFn receives throttled scan progress updates.
type ProgressFn func(model.ScanProgress)

// DeltaFn receives batches of newly discovered file entries and empty directories during scanning.
type DeltaFn func(entries []model.FileEntry, emptyDirs []model.FileEntry)

type inodeKey struct {
	dev int32
	ino uint64
}

type scannedItem struct {
	entry model.FileEntry
	inode inodeKey
}

type hashCacheKey struct {
	path    string
	size    int64
	modNano int64
}

type dirCacheKey struct {
	path    string
	modNano int64
}

type dirSizeSummary struct {
	size      int64
	count     int
	latestMod time.Time
}

var (
	// Process-level caches dramatically speed up repeat scans and folder switching.
	fullHashCacheMu sync.RWMutex
	fullHashCache   = make(map[hashCacheKey]string, 1024)

	dirSizeCacheMu sync.RWMutex
	dirSizeCache   = make(map[dirCacheKey]dirSizeSummary, 256)

	partialBufPool = sync.Pool{
		New: func() any {
			b := make([]byte, 8192)
			return &b
		},
	}
	fullBufPool = sync.Pool{
		New: func() any {
			b := make([]byte, 256*1024)
			return &b
		},
	}
)

// readDirUnsorted avoids os.ReadDir's O(N log N) lexicographical sort on every directory.
func readDirUnsorted(dir string) ([]os.DirEntry, error) {
	f, err := os.Open(dir)
	if err != nil {
		return nil, err
	}
	entries, err := f.ReadDir(-1)
	_ = f.Close()
	return entries, err
}

// Scan walks rootPath concurrently, collects macOS file metadata, folder sizes, and duplicates.
func Scan(ctx context.Context, rootPath string, cfg model.AppConfig, onProgress ProgressFn) (*Result, error) {
	return ScanStream(ctx, rootPath, cfg, onProgress, nil)
}

// ScanStream walks rootPath concurrently and streams newly discovered entries/empty dirs via onDelta.
func ScanStream(ctx context.Context, rootPath string, cfg model.AppConfig, onProgress ProgressFn, onDelta DeltaFn) (*Result, error) {
	start := time.Now()
	cleanRoot, err := filepath.Abs(filepath.Clean(rootPath))
	if err != nil {
		return nil, fmt.Errorf("invalid folder path: %w", err)
	}
	rootInfo, err := os.Stat(cleanRoot)
	if err != nil {
		return nil, fmt.Errorf("cannot read folder: %w", err)
	}
	if !rootInfo.IsDir() {
		return nil, fmt.Errorf("target is not a directory: %s", cleanRoot)
	}

	now := time.Now()
	matcher := config.NewProtectionMatcher(cfg.Whitelist)
	rootPrefix := cleanRoot
	if !strings.HasSuffix(rootPrefix, string(filepath.Separator)) {
		rootPrefix += string(filepath.Separator)
	}

	var (
		totalFiles       atomic.Int64
		totalDirs        atomic.Int64
		totalSize        atomic.Int64
		protectedSkipped atomic.Int64
		lastEmitNano     atomic.Int64

		mu          sync.Mutex
		items       = make([]scannedItem, 0, 512)
		emptyDirs   = make([]model.FileEntry, 0, 16)
		scanErrors  = make([]string, 0)
		topBuckets  = make(map[string]*model.FolderSizeItem)
		typeTotals  = make(map[string]*model.TypeSizeItem)
	)

	emit := func(stage, currentPath string, force bool) {
		if onProgress == nil {
			return
		}
		nowNano := time.Now().UnixNano()
		if !force {
			prev := lastEmitNano.Load()
			if nowNano-prev < int64(160*time.Millisecond) {
				return
			}
			if !lastEmitNano.CompareAndSwap(prev, nowNano) {
				return
			}
		} else {
			lastEmitNano.Store(nowNano)
		}
		onProgress(model.ScanProgress{
			Stage:        stage,
			ScannedFiles: int(totalFiles.Load()),
			ScannedDirs:  int(totalDirs.Load()),
			TotalBytes:   totalSize.Load(),
			CurrentPath:  currentPath,
		})
	}

	emit("scanning", cleanRoot, true)

	// Bounded concurrency pool keeps APFS NVMe saturated without hitting open-FD limits.
	workers := runtime.NumCPU() * 2
	if workers < 8 {
		workers = 8
	}
	if workers > 16 {
		workers = 16
	}
	sem := make(chan struct{}, workers)

	addTypeAndBucketLocked := func(relPath string, isTopDir bool, groupKey string, size int64, fileCount int, modTime time.Time) {
		if groupKey != "" {
			ti, ok := typeTotals[groupKey]
			if !ok {
				ti = &model.TypeSizeItem{
					Category: groupKey,
					Label:    TypeGroupLabel(groupKey),
				}
				typeTotals[groupKey] = ti
			}
			ti.Size += size
			ti.Count++
		}

		topName := relPath
		if idx := strings.IndexByte(relPath, filepath.Separator); idx >= 0 {
			topName = relPath[:idx]
		}
		if topName == "" || topName == "." {
			return
		}
		bucket, ok := topBuckets[topName]
		if !ok {
			bucket = &model.FolderSizeItem{
				Name:       topName,
				Path:       filepath.Join(cleanRoot, topName),
				IsDir:      isTopDir || strings.IndexByte(relPath, filepath.Separator) >= 0,
				ModifiedAt: modTime.Format(time.RFC3339),
			}
			topBuckets[topName] = bucket
		}
		bucket.Size += size
		bucket.FileCount += fileCount
		modStr := modTime.Format(time.RFC3339)
		if modStr > bucket.ModifiedAt {
			bucket.ModifiedAt = modStr
		}
	}

	var walkDir func(dir string) int
	walkDir = func(dir string) int {
		select {
		case <-ctx.Done():
			return 0
		default:
		}

		dirEntries, err := readDirUnsorted(dir)
		if err != nil {
			mu.Lock()
			scanErrors = append(scanErrors, fmt.Sprintf("read failed %s: %v", dir, err))
			mu.Unlock()
			return 0
		}

		siblingNames := make(map[string]bool, len(dirEntries))
		for _, de := range dirEntries {
			siblingNames[de.Name()] = true
		}
		hasMarker := HasProjectMarker(siblingNames)

		localItems := make([]scannedItem, 0, len(dirEntries))
		localEmpty := make([]model.FileEntry, 0)
		visibleItems := 0

		type subJob struct {
			fullPath string
			relPath  string
			name     string
			times    fileTimes
		}
		var subDirs []subJob
		var heavyJobs []struct {
			fullPath string
			relPath  string
			name     string
			isBundle bool
			times    fileTimes
			parent   string
		}

		for _, de := range dirEntries {
			select {
			case <-ctx.Done():
				return visibleItems
			default:
			}

			name := de.Name()
			fullPath := dir + string(filepath.Separator) + name
			relPath := strings.TrimPrefix(fullPath, rootPrefix)
			if relPath == "" {
				relPath = name
			}

			// Skip symlinks to prevent loops or escaping target directory.
			if de.Type()&os.ModeSymlink != 0 {
				visibleItems++
				continue
			}

			// Skip .git internals completely — zero wasted syscalls!
			if de.IsDir() && name == ".git" {
				visibleItems++
				continue
			}

			// Hidden file/folder filtering (except known hidden build cache dirs like .next / .venv).
			isKnownBuildDir := de.IsDir() && IsBuildArtifactDir(name, dir, hasMarker)
			if strings.HasPrefix(name, ".") && !cfg.Rules.IncludeHidden && !isKnownBuildDir {
				visibleItems++
				continue
			}

			// Zero-allocation precompiled whitelist & system guardrail check.
			if protected, _ := matcher.Check(fullPath); protected {
				protectedSkipped.Add(1)
				visibleItems++
				continue
			}

			info, err := de.Info()
			if err != nil {
				mu.Lock()
				scanErrors = append(scanErrors, fmt.Sprintf("stat failed %s: %v", fullPath, err))
				mu.Unlock()
				continue
			}
			visibleItems++
			times := extractTimes(info)

			if de.IsDir() {
				totalDirs.Add(1)
				emit("scanning", relPath, false)

				if isKnownBuildDir {
					heavyJobs = append(heavyJobs, struct {
						fullPath string
						relPath  string
						name     string
						isBundle bool
						times    fileTimes
						parent   string
					}{fullPath: fullPath, relPath: relPath, name: name, isBundle: false, times: times, parent: dir})
					continue
				}
				if IsMacBundle(name) {
					heavyJobs = append(heavyJobs, struct {
						fullPath string
						relPath  string
						name     string
						isBundle bool
						times    fileTimes
						parent   string
					}{fullPath: fullPath, relPath: relPath, name: name, isBundle: true, times: times, parent: dir})
					continue
				}

				subDirs = append(subDirs, subJob{
					fullPath: fullPath,
					relPath:  relPath,
					name:     name,
					times:    times,
				})
				continue
			}

			// Regular file
			if !info.Mode().IsRegular() {
				continue
			}
			size := info.Size()
			totalFiles.Add(1)
			totalSize.Add(size)
			tg := ClassifyTypeGroup(name, false)
			emit("scanning", relPath, false)

			localItems = append(localItems, scannedItem{
				entry: buildEntry(
					fullPath, relPath, name, strings.ToLower(filepath.Ext(name)), size,
					false, false, false, 0, times, now, tg.Key, false,
				),
				inode: inodeKey{dev: times.Dev, ino: times.Ino},
			})
		}

		// Commit regular files in this directory under one brief lock.
		if len(localItems) > 0 {
			var deltaBatch []model.FileEntry
			if onDelta != nil {
				deltaBatch = make([]model.FileEntry, len(localItems))
			}
			mu.Lock()
			for i, it := range localItems {
				items = append(items, it)
				addTypeAndBucketLocked(it.entry.RelPath, false, it.entry.TypeGroup, it.entry.Size, 1, time.Unix(it.entry.ModifiedAtUnix, 0))
				if deltaBatch != nil {
					deltaBatch[i] = it.entry
				}
			}
			mu.Unlock()
			if onDelta != nil {
				onDelta(deltaBatch, nil)
			}
		}

		// Dispatch heavy dirs (node_modules, .app) and child subdirs concurrently using bounded semaphore.
		var wg sync.WaitGroup

		for _, hj := range heavyJobs {
			job := hj
			runHeavy := func() {
				size, count, latestMod := dirSizeFastCached(ctx, job.fullPath, job.times.Modified, sem)
				if latestMod.IsZero() {
					latestMod = job.times.Modified
				}
				if !job.isBundle {
					if pInfo, err := os.Stat(job.parent); err == nil && pInfo.ModTime().After(latestMod) {
						latestMod = pInfo.ModTime()
					}
				}
				totalFiles.Add(int64(count))
				totalSize.Add(size)

				groupKey := "code"
				ext := ""
				if job.isBundle {
					groupKey = ClassifyTypeGroup(job.name, true).Key
					ext = strings.ToLower(filepath.Ext(job.name))
				}
				entry := buildEntry(
					job.fullPath, job.relPath, job.name, ext, size,
					true, job.isBundle, !job.isBundle, count,
					fileTimes{Created: job.times.Created, Modified: latestMod, Accessed: job.times.Accessed},
					now, groupKey, false,
				)
				mu.Lock()
				items = append(items, scannedItem{entry: entry})
				addTypeAndBucketLocked(job.relPath, true, groupKey, size, count, latestMod)
				mu.Unlock()
				emit("scanning", job.relPath, false)
				if onDelta != nil {
					onDelta([]model.FileEntry{entry}, nil)
				}
			}

			select {
			case sem <- struct{}{}:
				wg.Add(1)
				go func() {
					defer func() { <-sem; wg.Done() }()
					runHeavy()
				}()
			default:
				// Pool busy -> run inline to guarantee deadlock freedom!
				runHeavy()
			}
		}

		for _, sj := range subDirs {
			sub := sj
			runSub := func() {
				children := walkDir(sub.fullPath)
				if children == 0 {
					e := buildEntry(
						sub.fullPath, sub.relPath, sub.name, "", 0,
						true, false, false, 0, sub.times, now, "other", false,
					)
					mu.Lock()
					emptyDirs = append(emptyDirs, e)
					mu.Unlock()
					if onDelta != nil {
						onDelta(nil, []model.FileEntry{e})
					}
				}
			}

			select {
			case sem <- struct{}{}:
				wg.Add(1)
				go func() {
					defer func() { <-sem; wg.Done() }()
					runSub()
				}()
			default:
				// Pool busy -> recurse inline (prevents deadlock when nesting exceeds pool size)
				runSub()
			}
		}

		wg.Wait()
		if len(localEmpty) > 0 {
			mu.Lock()
			emptyDirs = append(emptyDirs, localEmpty...)
			mu.Unlock()
		}
		return visibleItems
	}

	walkDir(cleanRoot)
	if ctx.Err() != nil {
		return nil, ctx.Err()
	}

	// Unpack entries
	entries := make([]model.FileEntry, len(items))
	for i, it := range items {
		entries[i] = it.entry
	}

	totBytes := totalSize.Load()

	// Build sorted FolderBreakdown
	folderBreakdown := make([]model.FolderSizeItem, 0, len(topBuckets))
	for _, b := range topBuckets {
		if totBytes > 0 {
			b.Percent = round1(float64(b.Size) * 100 / float64(totBytes))
		}
		folderBreakdown = append(folderBreakdown, *b)
	}
	sort.Slice(folderBreakdown, func(i, j int) bool {
		return folderBreakdown[i].Size > folderBreakdown[j].Size
	})
	if len(folderBreakdown) > 25 {
		folderBreakdown = folderBreakdown[:25]
	}

	// Build sorted TypeBreakdown
	typeBreakdown := make([]model.TypeSizeItem, 0, len(typeTotals))
	for _, t := range typeTotals {
		if totBytes > 0 {
			t.Percent = round1(float64(t.Size) * 100 / float64(totBytes))
		}
		typeBreakdown = append(typeBreakdown, *t)
	}
	sort.Slice(typeBreakdown, func(i, j int) bool {
		return typeBreakdown[i].Size > typeBreakdown[j].Size
	})

	// Detect duplicate files using inode-deduped 3-point partial hash + cached full SHA-256
	emit("hashing", "Checking duplicate hashes...", true)
	minDupBytes := cfg.Rules.DuplicateMinKB * 1024
	if minDupBytes <= 0 {
		minDupBytes = 64 * 1024
	}
	dupGroups := findDuplicates(ctx, items, minDupBytes)

	res := &Result{
		RootPath:              cleanRoot,
		ScannedAt:             start,
		Duration:              time.Since(start),
		TotalFiles:            int(totalFiles.Load()),
		TotalDirs:             int(totalDirs.Load()),
		TotalSize:             totBytes,
		ProtectedSkippedCount: int(protectedSkipped.Load()),
		Entries:               entries,
		EmptyDirs:             emptyDirs,
		FolderBreakdown:       folderBreakdown,
		TypeBreakdown:         typeBreakdown,
		DuplicateGroups:       dupGroups,
		Errors:                scanErrors,
	}

	emit("done", cleanRoot, true)
	return res, nil
}

func buildEntry(
	fullPath, relPath, name, ext string,
	size int64,
	isDir, isBundle, isBuildArtifact bool,
	childCount int,
	times fileTimes,
	now time.Time,
	typeGroup string,
	protected bool,
) model.FileEntry {
	return model.FileEntry{
		Path:            fullPath,
		RelPath:         relPath,
		Name:            name,
		Ext:             ext,
		Size:            size,
		IsDir:           isDir,
		IsBundle:        isBundle,
		IsBuildArtifact: isBuildArtifact,
		ChildCount:      childCount,
		CreatedAt:       times.Created.Format(time.RFC3339),
		ModifiedAt:      times.Modified.Format(time.RFC3339),
		AccessedAt:      times.Accessed.Format(time.RFC3339),
		CreatedAtUnix:   times.Created.Unix(),
		ModifiedAtUnix:  times.Modified.Unix(),
		AccessedAtUnix:  times.Accessed.Unix(),
		AgeDaysCreated:  daysSince(now, times.Created),
		AgeDaysModified: daysSince(now, times.Modified),
		AgeDaysAccessed: daysSince(now, times.Accessed),
		TypeGroup:       typeGroup,
		Protected:       protected,
	}
}

func daysSince(now, t time.Time) int {
	if t.IsZero() || t.After(now) {
		return 0
	}
	return int(now.Sub(t).Hours() / 24)
}

func round1(v float64) float64 {
	return math.Round(v*10) / 10
}

// LookupCachedDirSize returns the cached total byte size for a scanned directory in O(1) time.
func LookupCachedDirSize(path string, modTime time.Time) (int64, bool) {
	ck := dirCacheKey{path: filepath.Clean(path), modNano: modTime.UnixNano()}
	dirSizeCacheMu.RLock()
	cached, ok := dirSizeCache[ck]
	dirSizeCacheMu.RUnlock()
	if ok {
		return cached.size, true
	}
	return 0, false
}

// dirSizeFastCached measures heavy build/bundle dirs concurrently using unsorted reads + mtime cache.
func dirSizeFastCached(ctx context.Context, root string, dirMod time.Time, sem chan struct{}) (int64, int, time.Time) {
	ck := dirCacheKey{path: root, modNano: dirMod.UnixNano()}
	dirSizeCacheMu.RLock()
	if cached, ok := dirSizeCache[ck]; ok {
		dirSizeCacheMu.RUnlock()
		return cached.size, cached.count, cached.latestMod
	}
	dirSizeCacheMu.RUnlock()

	var total atomic.Int64
	var count atomic.Int64
	var latestNano atomic.Int64

	var walk func(d string)
	walk = func(d string) {
		select {
		case <-ctx.Done():
			return
		default:
		}
		entries, err := readDirUnsorted(d)
		if err != nil {
			return
		}
		var wg sync.WaitGroup
		var localBytes int64
		var localCount int64
		var localLatest int64

		for _, de := range entries {
			if de.Type()&os.ModeSymlink != 0 {
				continue
			}
			full := d + string(filepath.Separator) + de.Name()
			if de.IsDir() {
				select {
				case sem <- struct{}{}:
					wg.Add(1)
					sub := full
					go func() {
						defer func() { <-sem; wg.Done() }()
						walk(sub)
					}()
				default:
					walk(full)
				}
				continue
			}
			info, err := de.Info()
			if err != nil {
				continue
			}
			localBytes += info.Size()
			localCount++
			if mn := info.ModTime().UnixNano(); mn > localLatest {
				localLatest = mn
			}
		}

		if localBytes > 0 {
			total.Add(localBytes)
		}
		if localCount > 0 {
			count.Add(localCount)
		}
		if localLatest > 0 {
			for {
				cur := latestNano.Load()
				if localLatest <= cur || latestNano.CompareAndSwap(cur, localLatest) {
					break
				}
			}
		}
		wg.Wait()
	}

	walk(root)
	var latest time.Time
	if ln := latestNano.Load(); ln > 0 {
		latest = time.Unix(0, ln)
	}
	summary := dirSizeSummary{
		size:      total.Load(),
		count:     int(count.Load()),
		latestMod: latest,
	}

	if ctx.Err() == nil {
		dirSizeCacheMu.Lock()
		if len(dirSizeCache) > 2000 {
			clear(dirSizeCache)
		}
		dirSizeCache[ck] = summary
		dirSizeCacheMu.Unlock()
	}
	return summary.size, summary.count, summary.latestMod
}

var copyNamePattern = regexp.MustCompile(`(?i)((\s*\(\d+\))|(\s+copy(\s+\d+)?)|(\s*副本(\s*\d+)?)|(-\d+))\.[^.]+$`)

func findDuplicates(ctx context.Context, items []scannedItem, minBytes int64) []model.DuplicateGroup {
	bySize := make(map[int64][]scannedItem)
	for _, it := range items {
		e := it.entry
		if e.IsDir || e.IsBundle || e.IsBuildArtifact || e.Protected || e.Size < minBytes {
			continue
		}
		bySize[e.Size] = append(bySize[e.Size], it)
	}

	// Stage 1: Filter hardlinks (same dev+ino) & compute 3-point partial hash (head + mid + tail)
	partialCandidates := make([]model.FileEntry, 0)
	for _, group := range bySize {
		if len(group) < 2 {
			continue
		}
		seenIno := make(map[inodeKey]bool, len(group))
		uniqueInodes := make([]model.FileEntry, 0, len(group))
		for _, it := range group {
			if it.inode.ino != 0 {
				if seenIno[it.inode] {
					continue // hardlink to same data blocks, not a space-wasting duplicate
				}
				seenIno[it.inode] = true
			}
			uniqueInodes = append(uniqueInodes, it.entry)
		}
		if len(uniqueInodes) >= 2 {
			partialCandidates = append(partialCandidates, uniqueInodes...)
		}
	}
	if len(partialCandidates) == 0 {
		return []model.DuplicateGroup{}
	}

	partialResults := hashEntriesParallel(ctx, partialCandidates, partialHashFile)
	byPartial := make(map[string][]model.FileEntry)
	for _, item := range partialResults {
		if item.hash != "" {
			key := fmt.Sprintf("%d:%s", item.entry.Size, item.hash)
			byPartial[key] = append(byPartial[key], item.entry)
		}
	}

	// Stage 2: Full SHA-256 (with 256KB pooled buffer + mtime cache) only for partial collisions
	fullCandidates := make([]model.FileEntry, 0)
	for _, group := range byPartial {
		if len(group) >= 2 {
			fullCandidates = append(fullCandidates, group...)
		}
	}
	if len(fullCandidates) == 0 {
		return []model.DuplicateGroup{}
	}

	fullResults := hashEntriesParallel(ctx, fullCandidates, fullHashFileCached)
	byFull := make(map[string][]model.FileEntry)
	for _, item := range fullResults {
		if item.hash != "" {
			byFull[item.hash] = append(byFull[item.hash], item.entry)
		}
	}

	groups := make([]model.DuplicateGroup, 0)
	for hash, files := range byFull {
		if len(files) < 2 {
			continue
		}
		sort.Slice(files, func(i, j int) bool {
			ci := copyNamePattern.MatchString(files[i].Name)
			cj := copyNamePattern.MatchString(files[j].Name)
			if ci != cj {
				return !ci
			}
			if len(files[i].RelPath) != len(files[j].RelPath) {
				return len(files[i].RelPath) < len(files[j].RelPath)
			}
			return files[i].CreatedAtUnix < files[j].CreatedAtUnix
		})

		dupItems := make([]model.DuplicateFileItem, 0, len(files))
		for idx, f := range files {
			rec := "clean"
			if idx == 0 {
				rec = "keep"
			}
			dupItems = append(dupItems, model.DuplicateFileItem{
				Path:       f.Path,
				RelPath:    f.RelPath,
				Name:       f.Name,
				Size:       f.Size,
				CreatedAt:  f.CreatedAt,
				ModifiedAt: f.ModifiedAt,
				Recommend:  rec,
			})
		}

		size := files[0].Size
		groups = append(groups, model.DuplicateGroup{
			Hash:        hash[:16],
			Size:        size,
			Reclaimable: size * int64(len(files)-1),
			FileCount:   len(files),
			Files:       dupItems,
		})
	}

	sort.Slice(groups, func(i, j int) bool {
		return groups[i].Reclaimable > groups[j].Reclaimable
	})
	return groups
}

type hashResult struct {
	entry model.FileEntry
	hash  string
}

func hashEntriesParallel(ctx context.Context, entries []model.FileEntry, fn func(model.FileEntry) (string, error)) []hashResult {
	workers := runtime.NumCPU()
	if workers > 8 {
		workers = 8
	}
	if workers < 2 {
		workers = 2
	}

	jobs := make(chan model.FileEntry, len(entries))
	out := make([]hashResult, 0, len(entries))
	var mu sync.Mutex
	var wg sync.WaitGroup

	for range workers {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for e := range jobs {
				select {
				case <-ctx.Done():
					return
				default:
				}
				h, err := fn(e)
				if err == nil && h != "" {
					mu.Lock()
					out = append(out, hashResult{entry: e, hash: h})
					mu.Unlock()
				}
			}
		}()
	}

	for _, e := range entries {
		jobs <- e
	}
	close(jobs)
	wg.Wait()
	return out
}

// partialHashFile samples head + middle + tail (3 × 8KB) using pooled buffers to eliminate false collisions.
func partialHashFile(e model.FileEntry) (string, error) {
	f, err := os.Open(e.Path)
	if err != nil {
		return "", err
	}
	defer f.Close()

	const chunk = 8192
	bufPtr := partialBufPool.Get().(*[]byte)
	buf := *bufPtr
	defer partialBufPool.Put(bufPtr)

	h := sha256.New()

	// Head 8KB
	n, err := io.ReadFull(f, buf)
	if err != nil && err != io.EOF && err != io.ErrUnexpectedEOF {
		return "", err
	}
	h.Write(buf[:n])

	// Middle 8KB (for files > 32KB)
	if e.Size > chunk*4 {
		midOff := (e.Size - chunk) / 2
		if _, err := f.Seek(midOff, io.SeekStart); err == nil {
			nMid, errMid := io.ReadFull(f, buf)
			if errMid == nil || errMid == io.EOF || errMid == io.ErrUnexpectedEOF {
				h.Write(buf[:nMid])
			}
		}
	}

	// Tail 8KB
	if e.Size > chunk*2 {
		if _, err := f.Seek(e.Size-chunk, io.SeekStart); err == nil {
			n2, err2 := io.ReadFull(f, buf)
			if err2 == nil || err2 == io.EOF || err2 == io.ErrUnexpectedEOF {
				h.Write(buf[:n2])
			}
		}
	}
	return hex.EncodeToString(h.Sum(nil)), nil
}

// fullHashFileCached computes full SHA-256 with a 256KB pooled buffer and mtime-keyed cache.
func fullHashFileCached(e model.FileEntry) (string, error) {
	key := hashCacheKey{path: e.Path, size: e.Size, modNano: e.ModifiedAtUnix}
	fullHashCacheMu.RLock()
	if cached, ok := fullHashCache[key]; ok {
		fullHashCacheMu.RUnlock()
		return cached, nil
	}
	fullHashCacheMu.RUnlock()

	f, err := os.Open(e.Path)
	if err != nil {
		return "", err
	}
	defer f.Close()

	bufPtr := fullBufPool.Get().(*[]byte)
	buf := *bufPtr
	defer fullBufPool.Put(bufPtr)

	h := sha256.New()
	if _, err := io.CopyBuffer(h, f, buf); err != nil {
		return "", err
	}
	sum := hex.EncodeToString(h.Sum(nil))

	fullHashCacheMu.Lock()
	if len(fullHashCache) > 50000 {
		clear(fullHashCache)
	}
	fullHashCache[key] = sum
	fullHashCacheMu.Unlock()
	return sum, nil
}
