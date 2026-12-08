package scanner

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"sift/internal/config"
	"sift/internal/model"
)

// SystemCachesVirtualPath identifies the built-in macOS cache & developer space-hog scan.
const SystemCachesVirtualPath = "@system-caches"

// Apple system-critical cache subdirectories under ~/Library/Caches that must never be touched.
var excludedAppleCacheNames = map[string]bool{
	"CloudKit":                                true,
	"FamilyCircle":                            true,
	"GeoServices":                             true,
	"PassKit":                                 true,
	"com.apple.bird":                          true,
	"com.apple.CloudKit":                      true,
	"com.apple.Spotlight":                     true,
	"com.apple.nsurlsessiond":                 true,
	"com.apple.akd":                           true,
	"com.apple.iCloudHelper":                  true,
	"com.apple.icloud.fmfd":                   true,
	"com.apple.AccountProfileRemoteViewService": true,
	"com.apple.AppleMediaServices":            true,
	"com.apple.commerce":                      true,
	"com.apple.appstore":                      true,
	"com.apple.Safari.SafeBrowsing":           true,
	"com.apple.HomeKit":                       true,
	"com.apple.TCC":                           true,
	"com.apple.security":                      true,
	"com.apple.containermanagerd":             true,
}

type cacheTargetSpec struct {
	path     string
	name     string
	relPath  string
	category string // "app_cache" | "dev_cache" | "app_log"
	safety   string // "safe" | "review"
	minBytes int64
}

// ScanSystemCaches safely inspects user-level macOS app caches, logs, and developer build/package caches.
// It is strictly read-only, respects user whitelist protection, and skips Apple system-critical caches.
func ScanSystemCaches(ctx context.Context, cfg model.AppConfig, onProgress ProgressFn) (model.ScanReport, error) {
	start := time.Now()
	now := time.Now()
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		return model.ScanReport{
			RootPath:  SystemCachesVirtualPath,
			ScannedAt: now.Format(time.RFC3339),
		}, err
	}

	matcher := config.NewProtectionMatcher(cfg.Whitelist)
	var specs []cacheTargetSpec
	seenPaths := make(map[string]bool)

	addSpec := func(sp cacheTargetSpec) {
		clean := filepath.Clean(sp.path)
		if seenPaths[clean] {
			return
		}
		seenPaths[clean] = true
		sp.path = clean
		specs = append(specs, sp)
	}

	// 1. Developer & package manager caches (highest ROI on macOS)
	devSingles := []struct {
		rel      string
		label    string
		category string
		safety   string
		minBytes int64
	}{
		{"Library/Caches/Homebrew", "Homebrew Cache", "dev_cache", "safe", 1 << 20},
		{"Library/Caches/pip", "pip Cache", "dev_cache", "safe", 1 << 20},
		{".cache/pip", "pip Cache (~/.cache)", "dev_cache", "safe", 1 << 20},
		{".cache/uv", "uv Python Cache", "dev_cache", "safe", 1 << 20},
		{".npm/_cacache", "npm Cache", "dev_cache", "safe", 1 << 20},
		{"Library/pnpm/store", "pnpm Store", "dev_cache", "safe", 2 << 20},
		{".pnpm-store", "pnpm Store", "dev_cache", "safe", 2 << 20},
		{".bun/install/cache", "Bun Package Cache", "dev_cache", "safe", 1 << 20},
		{"Library/Caches/Yarn", "Yarn Cache", "dev_cache", "safe", 1 << 20},
		{".yarn/cache", "Yarn Cache", "dev_cache", "safe", 1 << 20},
		{".cargo/registry/cache", "Cargo Registry Cache", "dev_cache", "safe", 1 << 20},
		{"go/pkg/mod/cache", "Go Module Cache", "dev_cache", "safe", 2 << 20},
		{".gradle/caches", "Gradle Cache", "dev_cache", "safe", 2 << 20},
		{"Library/Developer/CoreSimulator/Caches", "iOS Simulator Caches", "dev_cache", "safe", 2 << 20},
		{"Library/Caches/CocoaPods", "CocoaPods Cache", "dev_cache", "safe", 1 << 20},
		{".cache/huggingface", "HuggingFace Cache", "dev_cache", "review", 10 << 20},
		{".m2/repository", "Maven Repository", "dev_cache", "review", 5 << 20},
	}

	for _, ds := range devSingles {
		p := filepath.Join(home, ds.rel)
		if info, err := os.Lstat(p); err == nil && info.IsDir() {
			addSpec(cacheTargetSpec{
				path:     p,
				name:     ds.label,
				relPath:  "~/" + ds.rel,
				category: ds.category,
				safety:   ds.safety,
				minBytes: ds.minBytes,
			})
		}
	}

	// 2. Xcode DerivedData (each project folder inside is individually cleanable)
	derivedRoot := filepath.Join(home, "Library", "Developer", "Xcode", "DerivedData")
	if entries, err := readDirUnsorted(derivedRoot); err == nil {
		for _, de := range entries {
			name := de.Name()
			if strings.HasPrefix(name, ".") || name == "ModuleCache.noindex" {
				continue
			}
			p := filepath.Join(derivedRoot, name)
			addSpec(cacheTargetSpec{
				path:     p,
				name:     name,
				relPath:  "~/Library/Developer/Xcode/DerivedData/" + name,
				category: "dev_cache",
				safety:   "safe",
				minBytes: 1 << 20,
			})
		}
	}

	// 3. Xcode Archives (always marked "review" so user checks before trashing)
	archivesRoot := filepath.Join(home, "Library", "Developer", "Xcode", "Archives")
	if entries, err := readDirUnsorted(archivesRoot); err == nil {
		for _, de := range entries {
			name := de.Name()
			if strings.HasPrefix(name, ".") {
				continue
			}
			p := filepath.Join(archivesRoot, name)
			addSpec(cacheTargetSpec{
				path:     p,
				name:     "Xcode Archive · " + name,
				relPath:  "~/Library/Developer/Xcode/Archives/" + name,
				category: "dev_cache",
				safety:   "review",
				minBytes: 5 << 20,
			})
		}
	}

	// 4. User Application Caches (~/Library/Caches/*, skipping Apple critical & already-added dev caches)
	userCachesRoot := filepath.Join(home, "Library", "Caches")
	if entries, err := readDirUnsorted(userCachesRoot); err == nil {
		for _, de := range entries {
			name := de.Name()
			if strings.HasPrefix(name, ".") || excludedAppleCacheNames[name] {
				continue
			}
			if strings.HasPrefix(name, "com.apple.icloud") || strings.HasPrefix(name, "com.apple.akd") {
				continue
			}
			p := filepath.Join(userCachesRoot, name)
			addSpec(cacheTargetSpec{
				path:     p,
				name:     name,
				relPath:  "~/Library/Caches/" + name,
				category: "app_cache",
				safety:   "safe",
				minBytes: 2 << 20, // skip tiny <2MB noise to keep list focused on real space hogs
			})
		}
	}

	// 5. User Application Logs (~/Library/Logs/*)
	userLogsRoot := filepath.Join(home, "Library", "Logs")
	if entries, err := readDirUnsorted(userLogsRoot); err == nil {
		for _, de := range entries {
			name := de.Name()
			if strings.HasPrefix(name, ".") {
				continue
			}
			p := filepath.Join(userLogsRoot, name)
			addSpec(cacheTargetSpec{
				path:     p,
				name:     name,
				relPath:  "~/Library/Logs/" + name,
				category: "app_log",
				safety:   "safe",
				minBytes: 1 << 20,
			})
		}
	}

	// Concurrently measure sizes & timestamps of all candidate cache targets
	workers := runtime.NumCPU()
	if workers < 4 {
		workers = 4
	}
	if workers > 8 {
		workers = 8
	}

	sem := make(chan struct{}, workers)

	var (
		wg               sync.WaitGroup
		mu               sync.Mutex
		protectedSkipped atomic.Int64
		scannedItems     atomic.Int64
		scannedBytes     atomic.Int64
		candidates       = make([]model.JunkCandidate, 0, len(specs))
		largest          = make([]model.FileEntry, 0, len(specs))
	)

	jobs := make(chan cacheTargetSpec, len(specs))
	for _, sp := range specs {
		jobs <- sp
	}
	close(jobs)

	for i := 0; i < workers; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for sp := range jobs {
				select {
				case <-ctx.Done():
					return
				default:
				}

				if protected, _ := matcher.Check(sp.path); protected {
					protectedSkipped.Add(1)
					continue
				}

				fi, err := os.Lstat(sp.path)
				if err != nil || fi.Mode()&os.ModeSymlink != 0 {
					continue
				}

				var size int64
				var childCount int
				times := extractTimes(fi)
				modTime := times.Modified
				created := times.Created
				accessed := times.Accessed

				if fi.IsDir() {
					sz, cnt, latest := dirSizeFastCached(ctx, sp.path, fi.ModTime(), sem)
					size = sz
					childCount = cnt
					if !latest.IsZero() && latest.After(modTime) {
						modTime = latest
					}
				} else {
					size = fi.Size()
					childCount = 1
				}

				scannedItems.Add(int64(maxInt(1, childCount)))
				scannedBytes.Add(size)

				if onProgress != nil {
					onProgress(model.ScanProgress{
						Stage:        "scanning",
						ScannedFiles: int(scannedItems.Load()),
						ScannedDirs:  len(specs),
						TotalBytes:   scannedBytes.Load(),
						CurrentPath:  sp.relPath,
					})
				}

				if size < sp.minBytes {
					continue
				}

				ageCreated := daysSince(now, created)
				ageModified := daysSince(now, modTime)
				ageAccessed := daysSince(now, accessed)

				// Active cache modified today in ~/Library/Caches gets "review" to avoid disrupting running apps
				safety := sp.safety
				if sp.category == "app_cache" && ageModified == 0 && size < 50<<20 {
					safety = "review"
				}

				score := 88
				if safety != "safe" {
					score = 68
				} else if size >= 200<<20 {
					score = 96
				} else if size >= 50<<20 {
					score = 92
				}

				entry := model.FileEntry{
					Path:            sp.path,
					RelPath:         sp.relPath,
					Name:            sp.name,
					Size:            size,
					IsDir:           fi.IsDir(),
					IsBuildArtifact: sp.category == "dev_cache",
					ChildCount:      childCount,
					CreatedAt:       created.Format(time.RFC3339),
					ModifiedAt:      modTime.Format(time.RFC3339),
					AccessedAt:      accessed.Format(time.RFC3339),
					AgeDaysCreated:  ageCreated,
					AgeDaysModified: ageModified,
					AgeDaysAccessed: ageAccessed,
					TypeGroup:       sp.category,
				}

				cand := model.JunkCandidate{
					Path:            sp.path,
					RelPath:         sp.relPath,
					Name:            sp.name,
					Size:            size,
					IsDir:           fi.IsDir(),
					Category:        sp.category,
					CategoryLabel:   sp.category,
					Safety:          safety,
					Score:           score,
					CreatedAt:       entry.CreatedAt,
					ModifiedAt:      entry.ModifiedAt,
					AccessedAt:      entry.AccessedAt,
					AgeDaysCreated:  ageCreated,
					AgeDaysModified: ageModified,
					AgeDaysAccessed: ageAccessed,
				}

				mu.Lock()
				candidates = append(candidates, cand)
				largest = append(largest, entry)
				mu.Unlock()
			}
		}()
	}
	wg.Wait()

	if ctx.Err() != nil {
		return model.ScanReport{}, ctx.Err()
	}

	sort.Slice(candidates, func(i, j int) bool {
		if candidates[i].Safety != candidates[j].Safety {
			return candidates[i].Safety == "safe"
		}
		return candidates[i].Size > candidates[j].Size
	})
	sort.Slice(largest, func(i, j int) bool {
		return largest[i].Size > largest[j].Size
	})

	var summary model.ScanSummary
	summary.TotalFiles = int(scannedItems.Load())
	summary.TotalDirs = len(candidates)
	summary.ProtectedSkippedCount = int(protectedSkipped.Load())
	summary.DurationMs = time.Since(start).Milliseconds()

	for _, c := range candidates {
		summary.TotalSize += c.Size
		summary.JunkCount++
		summary.JunkTotalSize += c.Size
		if c.Safety == "safe" {
			summary.SafeJunkCount++
			summary.SafeJunkSize += c.Size
		} else {
			summary.ReviewJunkCount++
			summary.ReviewJunkSize += c.Size
		}
	}

	return model.ScanReport{
		RootPath:       SystemCachesVirtualPath,
		ScannedAt:      now.Format(time.RFC3339),
		Summary:        summary,
		JunkCandidates: candidates,
		LargestFiles:   largest,
	}, nil
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
