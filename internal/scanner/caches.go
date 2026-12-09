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

// PartialReportFn receives throttled partial ScanReports while cache scanning runs.
type PartialReportFn func(model.ScanReport)

// ScanSystemCaches safely inspects curated user-level system/app caches, logs, and developer caches.
// On Windows, this runs C-drive Quick Clean mode (Temp, browser caches, GPU/shader caches, dev caches, old installers).
// It is strictly read-only, respects user whitelist protection, and excludes system-critical locations.
func ScanSystemCaches(ctx context.Context, cfg model.AppConfig, onProgress ProgressFn) (model.ScanReport, error) {
	return ScanSystemCachesStream(ctx, cfg, onProgress, nil)
}

// ScanSystemCachesStream inspects curated cache targets and emits throttled partial reports via onPartial.
func ScanSystemCachesStream(ctx context.Context, cfg model.AppConfig, onProgress ProgressFn, onPartial PartialReportFn) (model.ScanReport, error) {
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		return model.ScanReport{
			RootPath:  SystemCachesVirtualPath,
			ScannedAt: time.Now().Format(time.RFC3339),
		}, err
	}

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

	switch runtime.GOOS {
	case "windows":
		localAppData := os.Getenv("LOCALAPPDATA")
		if localAppData == "" {
			localAppData = filepath.Join(home, "AppData", "Local")
		}
		roamingAppData := os.Getenv("APPDATA")
		if roamingAppData == "" {
			roamingAppData = filepath.Join(home, "AppData", "Roaming")
		}
		tempDir := os.Getenv("TEMP")
		if tempDir == "" {
			tempDir = filepath.Join(localAppData, "Temp")
		}
		collectWindowsCacheSpecs(home, localAppData, roamingAppData, tempDir, cfg, addSpec)
	case "darwin":
		collectDarwinCacheSpecs(home, addSpec)
	default:
		collectLinuxCacheSpecs(home, addSpec)
	}

	return scanCacheSpecs(ctx, specs, cfg, onProgress, onPartial)
}

func collectDarwinCacheSpecs(home string, addSpec func(cacheTargetSpec)) {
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
}

func isWindowsInstallerName(lowerName string) bool {
	ext := filepath.Ext(lowerName)
	switch ext {
	case ".msi", ".msix", ".appx", ".iso":
		return true
	case ".exe":
		return strings.Contains(lowerName, "setup") ||
			strings.Contains(lowerName, "installer") ||
			strings.Contains(lowerName, "install")
	default:
		return false
	}
}

// collectWindowsCacheSpecs gathers high-ROI, safe, non-admin C-drive quick-clean targets.
func collectWindowsCacheSpecs(home, localAppData, roamingAppData, tempDir string, cfg model.AppConfig, addSpec func(cacheTargetSpec)) {
	addIfDir := func(p, label, relPath, category, safety string, minBytes int64) {
		if info, err := os.Lstat(p); err == nil && info.IsDir() && info.Mode()&os.ModeSymlink == 0 {
			addSpec(cacheTargetSpec{
				path:     p,
				name:     label,
				relPath:  relPath,
				category: category,
				safety:   safety,
				minBytes: minBytes,
			})
		}
	}

	// 1. User Temp directory (%LOCALAPPDATA%\Temp) — top-level entries individually selectable
	if tempDir != "" {
		if entries, err := readDirUnsorted(tempDir); err == nil {
			for _, de := range entries {
				name := de.Name()
				if strings.HasPrefix(name, ".") {
					continue
				}
				p := filepath.Join(tempDir, name)
				addSpec(cacheTargetSpec{
					path:     p,
					name:     name,
					relPath:  `%TEMP%\` + name,
					category: "app_cache",
					safety:   "safe",
					minBytes: 512 << 10,
				})
			}
		}
	}

	// 2. Crash dumps, GPU/DirectX shader caches, Windows Error Reporting & INetCache
	addIfDir(filepath.Join(localAppData, "CrashDumps"), "Crash Dumps", `%LOCALAPPDATA%\CrashDumps`, "app_log", "safe", 1<<20)
	addIfDir(filepath.Join(localAppData, "D3DSCache"), "DirectX Shader Cache", `%LOCALAPPDATA%\D3DSCache`, "app_cache", "safe", 1<<20)
	addIfDir(filepath.Join(localAppData, "NVIDIA", "DXCache"), "NVIDIA DXCache", `%LOCALAPPDATA%\NVIDIA\DXCache`, "app_cache", "safe", 2<<20)
	addIfDir(filepath.Join(localAppData, "NVIDIA", "GLCache"), "NVIDIA GLCache", `%LOCALAPPDATA%\NVIDIA\GLCache`, "app_cache", "safe", 2<<20)
	addIfDir(filepath.Join(localAppData, "AMD", "DxCache"), "AMD DxCache", `%LOCALAPPDATA%\AMD\DxCache`, "app_cache", "safe", 2<<20)
	addIfDir(filepath.Join(localAppData, "Microsoft", "Windows", "WER"), "Windows Error Reporting", `%LOCALAPPDATA%\Microsoft\Windows\WER`, "app_log", "safe", 1<<20)
	addIfDir(filepath.Join(localAppData, "Microsoft", "Windows", "INetCache"), "Windows INetCache", `%LOCALAPPDATA%\Microsoft\Windows\INetCache`, "app_cache", "safe", 2<<20)

	// 3. Browser cache-only subdirectories (never touches cookies, profiles, or bookmarks)
	browserBases := []struct {
		label string
		rel   []string
	}{
		{"Chrome", []string{"Google", "Chrome", "User Data", "Default"}},
		{"Edge", []string{"Microsoft", "Edge", "User Data", "Default"}},
		{"Brave", []string{"BraveSoftware", "Brave-Browser", "User Data", "Default"}},
	}
	for _, b := range browserBases {
		baseDir := filepath.Join(append([]string{localAppData}, b.rel...)...)
		for _, sub := range []string{"Cache", "Code Cache", "GPUCache"} {
			addIfDir(
				filepath.Join(baseDir, sub),
				b.label+" "+sub,
				`%LOCALAPPDATA%\`+strings.Join(append(append([]string{}, b.rel...), sub), `\`),
				"app_cache",
				"safe",
				2<<20,
			)
		}
	}
	// Firefox profile cache2 folders
	ffProfiles := filepath.Join(localAppData, "Mozilla", "Firefox", "Profiles")
	if entries, err := readDirUnsorted(ffProfiles); err == nil {
		for _, de := range entries {
			if !de.IsDir() {
				continue
			}
			addIfDir(
				filepath.Join(ffProfiles, de.Name(), "cache2"),
				"Firefox Cache ("+de.Name()+")",
				`%LOCALAPPDATA%\Mozilla\Firefox\Profiles\`+de.Name()+`\cache2`,
				"app_cache",
				"safe",
				2<<20,
			)
		}
	}

	// 4. Developer & package manager caches on C:
	addIfDir(filepath.Join(localAppData, "npm-cache"), "npm Cache", `%LOCALAPPDATA%\npm-cache`, "dev_cache", "safe", 1<<20)
	addIfDir(filepath.Join(roamingAppData, "npm-cache"), "npm Cache (Roaming)", `%APPDATA%\npm-cache`, "dev_cache", "safe", 1<<20)
	addIfDir(filepath.Join(localAppData, "pnpm", "store"), "pnpm Store", `%LOCALAPPDATA%\pnpm\store`, "dev_cache", "safe", 2<<20)
	addIfDir(filepath.Join(localAppData, "Yarn", "Cache"), "Yarn Cache", `%LOCALAPPDATA%\Yarn\Cache`, "dev_cache", "safe", 1<<20)
	addIfDir(filepath.Join(localAppData, "pip", "Cache"), "pip Cache", `%LOCALAPPDATA%\pip\Cache`, "dev_cache", "safe", 1<<20)
	addIfDir(filepath.Join(localAppData, "uv", "cache"), "uv Python Cache", `%LOCALAPPDATA%\uv\cache`, "dev_cache", "safe", 1<<20)
	addIfDir(filepath.Join(localAppData, "NuGet", "v3-cache"), "NuGet Cache", `%LOCALAPPDATA%\NuGet\v3-cache`, "dev_cache", "safe", 1<<20)
	addIfDir(filepath.Join(home, ".bun", "install", "cache"), "Bun Package Cache", `~\.bun\install\cache`, "dev_cache", "safe", 1<<20)
	addIfDir(filepath.Join(home, ".cargo", "registry", "cache"), "Cargo Registry Cache", `~\.cargo\registry\cache`, "dev_cache", "safe", 1<<20)
	addIfDir(filepath.Join(home, "go", "pkg", "mod", "cache"), "Go Module Cache", `~\go\pkg\mod\cache`, "dev_cache", "safe", 2<<20)
	addIfDir(filepath.Join(home, ".gradle", "caches"), "Gradle Cache", `~\.gradle\caches`, "dev_cache", "safe", 2<<20)
	addIfDir(filepath.Join(home, ".nuget", "packages"), "NuGet Packages", `~\.nuget\packages`, "dev_cache", "review", 10<<20)
	addIfDir(filepath.Join(home, ".m2", "repository"), "Maven Repository", `~\.m2\repository`, "dev_cache", "review", 5<<20)
	addIfDir(filepath.Join(home, ".cache", "huggingface"), "HuggingFace Cache", `~\.cache\huggingface`, "dev_cache", "review", 10<<20)

	// 5. Electron / desktop app caches & logs under %APPDATA% (skip Microsoft credentials/system dirs)
	if entries, err := readDirUnsorted(roamingAppData); err == nil {
		for _, de := range entries {
			name := de.Name()
			if !de.IsDir() || strings.HasPrefix(name, ".") || strings.EqualFold(name, "Microsoft") {
				continue
			}
			appDir := filepath.Join(roamingAppData, name)
			for _, sub := range []struct {
				dir string
				cat string
			}{
				{"Cache", "app_cache"},
				{"Code Cache", "app_cache"},
				{"GPUCache", "app_cache"},
				{"CachedData", "app_cache"},
				{"logs", "app_log"},
			} {
				addIfDir(
					filepath.Join(appDir, sub.dir),
					name+" "+sub.dir,
					`%APPDATA%\`+name+`\`+sub.dir,
					sub.cat,
					"safe",
					2<<20,
				)
			}
		}
	}

	// 6. Aged Windows installers in Downloads
	installerAgeDays := cfg.Rules.InstallerAgeDays
	if installerAgeDays <= 0 {
		installerAgeDays = 14
	}
	downloadsDir := filepath.Join(home, "Downloads")
	if entries, err := readDirUnsorted(downloadsDir); err == nil {
		now := time.Now()
		for _, de := range entries {
			if de.IsDir() {
				continue
			}
			name := de.Name()
			lower := strings.ToLower(name)
			if !isWindowsInstallerName(lower) {
				continue
			}
			p := filepath.Join(downloadsDir, name)
			fi, err := os.Lstat(p)
			if err != nil || fi.Mode()&os.ModeSymlink != 0 {
				continue
			}
			if daysSince(now, fi.ModTime()) < installerAgeDays {
				continue
			}
			safety := "safe"
			if strings.HasSuffix(lower, ".iso") || strings.HasSuffix(lower, ".exe") {
				safety = "review"
			}
			addSpec(cacheTargetSpec{
				path:     p,
				name:     name,
				relPath:  `~\Downloads\` + name,
				category: "installer",
				safety:   safety,
				minBytes: 2 << 20,
			})
		}
	}
}

func collectLinuxCacheSpecs(home string, addSpec func(cacheTargetSpec)) {
	cacheRoot := filepath.Join(home, ".cache")
	if entries, err := readDirUnsorted(cacheRoot); err == nil {
		for _, de := range entries {
			name := de.Name()
			if strings.HasPrefix(name, ".") {
				continue
			}
			addSpec(cacheTargetSpec{
				path:     filepath.Join(cacheRoot, name),
				name:     name,
				relPath:  "~/.cache/" + name,
				category: "app_cache",
				safety:   "safe",
				minBytes: 2 << 20,
			})
		}
	}
}

func scanCacheSpecs(ctx context.Context, specs []cacheTargetSpec, cfg model.AppConfig, onProgress ProgressFn, onPartial PartialReportFn) (model.ScanReport, error) {
	start := time.Now()
	now := time.Now()
	matcher := config.NewProtectionMatcher(cfg.Whitelist)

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
		lastPartialNano  atomic.Int64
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
				var candCopy []model.JunkCandidate
				var largeCopy []model.FileEntry
				if onPartial != nil && ctx.Err() == nil {
					nowNano := time.Now().UnixNano()
					prev := lastPartialNano.Load()
					if (prev == 0 || nowNano-prev >= int64(350*time.Millisecond)) && lastPartialNano.CompareAndSwap(prev, nowNano) {
						candCopy = make([]model.JunkCandidate, len(candidates))
						copy(candCopy, candidates)
						largeCopy = make([]model.FileEntry, len(largest))
						copy(largeCopy, largest)
					}
				}
				mu.Unlock()

				if candCopy != nil {
					onPartial(buildCacheReport(now, start, int(scannedItems.Load()), int(protectedSkipped.Load()), candCopy, largeCopy))
				}
			}
		}()
	}
	wg.Wait()

	if ctx.Err() != nil {
		return model.ScanReport{}, ctx.Err()
	}

	return buildCacheReport(now, start, int(scannedItems.Load()), int(protectedSkipped.Load()), candidates, largest), nil
}

func buildCacheReport(now, start time.Time, scannedItems, protectedSkipped int, candidates []model.JunkCandidate, largest []model.FileEntry) model.ScanReport {
	sort.Slice(candidates, func(i, j int) bool {
		if candidates[i].Safety != candidates[j].Safety {
			return candidates[i].Safety == "safe"
		}
		if candidates[i].Size != candidates[j].Size {
			return candidates[i].Size > candidates[j].Size
		}
		return candidates[i].Path < candidates[j].Path
	})
	sort.Slice(largest, func(i, j int) bool {
		if largest[i].Size != largest[j].Size {
			return largest[i].Size > largest[j].Size
		}
		return largest[i].Path < largest[j].Path
	})

	var summary model.ScanSummary
	summary.TotalFiles = scannedItems
	summary.TotalDirs = len(candidates)
	summary.ProtectedSkippedCount = protectedSkipped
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
		RootPath:        SystemCachesVirtualPath,
		ScannedAt:       now.Format(time.RFC3339),
		Summary:         summary,
		FolderBreakdown: []model.FolderSizeItem{},
		TypeBreakdown:   []model.TypeSizeItem{},
		JunkCandidates:  candidates,
		LargestFiles:    largest,
		DuplicateGroups: []model.DuplicateGroup{},
		Errors:          []string{},
	}
}

func maxInt(a, b int) int {
	if a > b {
		return a
	}
	return b
}
