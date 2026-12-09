package config

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"

	"sift/internal/model"
)

// DefaultConfig returns sensible macOS defaults for junk analysis & protection.
func DefaultConfig() model.AppConfig {
	return model.AppConfig{
		Language:      "system",
		Theme:         "system",
		Whitelist:     []string{},
		RecentFolders: []string{},
		Rules: model.RuleConfig{
			InstallerAgeDays:      14,
			StaleFileDays:         90,
			BuildArtifactIdleDays: 30,
			OldScreenshotDays:     30,
			LargeFileMB:           100,
			DuplicateMinKB:        64,
			IncludeHidden:         false,
		},
		Watch: model.WatchConfig{
			Configured:  true,
			Paused:      false,
			CloseToTray: true,
			Notify:      true,
			Rules:       []model.WatchRule{},
		},
	}
}

// Store persists AppConfig safely to disk.
type Store struct {
	mu   sync.RWMutex
	path string
	cfg  model.AppConfig
}

// NewStore creates a config store in dir (e.g. macOS Application Support/Sift).
func NewStore(dir string) *Store {
	s := &Store{
		path: filepath.Join(dir, "config.json"),
		cfg:  DefaultConfig(),
	}
	_ = s.load()
	return s
}

func (s *Store) load() error {
	data, err := os.ReadFile(s.path)
	if err != nil {
		return err
	}
	var loaded model.AppConfig
	if err := json.Unmarshal(data, &loaded); err != nil {
		return err
	}
	s.cfg = normalizeConfig(loaded)
	return nil
}

func normalizeLanguage(raw string) string {
	tag := strings.TrimSpace(strings.ReplaceAll(raw, "_", "-"))
	lower := strings.ToLower(tag)
	switch lower {
	case "", "system", "auto":
		return "system"
	case "en":
		return "en"
	case "zh", "zh-cn", "zh-hans":
		return "zh-CN"
	case "zh-tw", "zh-hk", "zh-mo", "zh-hant":
		return "zh-TW"
	case "ja", "ja-jp":
		return "ja"
	case "ko", "ko-kr":
		return "ko"
	case "de", "de-de", "de-at", "de-ch":
		return "de"
	case "fr", "fr-fr", "fr-ca":
		return "fr"
	case "es", "es-es", "es-mx":
		return "es"
	default:
		// Preserve valid BCP-47 tags so future locales don't get wiped out.
		if len(tag) >= 2 && len(tag) <= 16 && !strings.ContainsAny(tag, " \t\n/\\") {
			return tag
		}
		return "system"
	}
}

func normalizeConfig(cfg model.AppConfig) model.AppConfig {
	def := DefaultConfig()
	cfg.Language = normalizeLanguage(cfg.Language)
	if cfg.Theme != "system" && cfg.Theme != "light" && cfg.Theme != "dark" {
		cfg.Theme = def.Theme
	}
	if cfg.Rules.InstallerAgeDays <= 0 {
		cfg.Rules.InstallerAgeDays = def.Rules.InstallerAgeDays
	}
	if cfg.Rules.StaleFileDays <= 0 {
		cfg.Rules.StaleFileDays = def.Rules.StaleFileDays
	}
	if cfg.Rules.BuildArtifactIdleDays <= 0 {
		cfg.Rules.BuildArtifactIdleDays = def.Rules.BuildArtifactIdleDays
	}
	if cfg.Rules.OldScreenshotDays <= 0 {
		cfg.Rules.OldScreenshotDays = def.Rules.OldScreenshotDays
	}
	if cfg.Rules.LargeFileMB <= 0 {
		cfg.Rules.LargeFileMB = def.Rules.LargeFileMB
	}
	if cfg.Rules.DuplicateMinKB <= 0 {
		cfg.Rules.DuplicateMinKB = def.Rules.DuplicateMinKB
	}

	seen := make(map[string]struct{}, len(cfg.Whitelist))
	cleaned := make([]string, 0, len(cfg.Whitelist))
	for _, p := range cfg.Whitelist {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		cp := filepath.Clean(p)
		if _, ok := seen[cp]; !ok {
			seen[cp] = struct{}{}
			cleaned = append(cleaned, cp)
		}
	}
	cfg.Whitelist = cleaned

	const maxRecentFolders = 5
	recentSeen := make(map[string]struct{}, len(cfg.RecentFolders))
	recentCleaned := make([]string, 0, maxRecentFolders)
	for _, p := range cfg.RecentFolders {
		p = strings.TrimSpace(p)
		if p == "" {
			continue
		}
		cp := filepath.Clean(p)
		if _, ok := recentSeen[cp]; !ok {
			recentSeen[cp] = struct{}{}
			recentCleaned = append(recentCleaned, cp)
			if len(recentCleaned) >= maxRecentFolders {
				break
			}
		}
	}
	cfg.RecentFolders = recentCleaned
	cfg.Watch = normalizeWatchConfig(cfg.Watch)
	return cfg
}

func normalizeWatchConfig(w model.WatchConfig) model.WatchConfig {
	if !w.Configured {
		w.Configured = true
		w.CloseToTray = true
		w.Notify = true
	}
	ci := runtime.GOOS == "windows"
	seen := make(map[string]struct{}, len(w.Rules))
	normalized := make([]model.WatchRule, 0, len(w.Rules))
	for _, r := range w.Rules {
		rawPath := strings.TrimSpace(r.Path)
		if rawPath == "" {
			continue
		}
		cp := filepath.Clean(rawPath)
		if protected, _ := IsPathProtected(cp, nil); protected {
			continue
		}
		key := normalizeMatchPath(cp, ci)
		if _, exists := seen[key]; exists {
			continue
		}
		seen[key] = struct{}{}

		id := strings.TrimSpace(r.ID)
		if id == "" {
			id = randomRuleID()
		}
		strategy := r.Strategy
		if strategy != "by_type" && strategy != "by_date" && strategy != "hybrid" {
			strategy = "by_type"
		}
		mode := r.Mode
		if mode != "auto" && mode != "notify" {
			mode = "auto"
		}
		delay := r.DelaySeconds
		if delay <= 0 {
			delay = 5
		} else if delay < 2 {
			delay = 2
		} else if delay > 300 {
			delay = 300
		}
		normalized = append(normalized, model.WatchRule{
			ID:            id,
			Path:          cp,
			Enabled:       r.Enabled,
			Strategy:      strategy,
			Mode:          mode,
			OrganizeDirs:  r.OrganizeDirs,
			IncludeHidden: r.IncludeHidden,
			DelaySeconds:  delay,
		})
	}
	w.Rules = normalized
	return w
}

func randomRuleID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func cloneConfig(cfg model.AppConfig) model.AppConfig {
	out := cfg
	out.Whitelist = append([]string{}, cfg.Whitelist...)
	out.RecentFolders = append([]string{}, cfg.RecentFolders...)
	out.Watch.Rules = append([]model.WatchRule{}, cfg.Watch.Rules...)
	return out
}

// Get returns a copy of the current configuration.
func (s *Store) Get() model.AppConfig {
	s.mu.RLock()
	defer s.mu.RUnlock()
	return cloneConfig(s.cfg)
}

// Save normalizes and persists the configuration.
func (s *Store) Save(cfg model.AppConfig) (model.AppConfig, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.cfg = normalizeConfig(cfg)
	if err := os.MkdirAll(filepath.Dir(s.path), 0o755); err != nil {
		return cloneConfig(s.cfg), err
	}
	data, err := json.MarshalIndent(s.cfg, "", "  ")
	if err != nil {
		return cloneConfig(s.cfg), err
	}
	if err := os.WriteFile(s.path, data, 0o644); err != nil {
		return cloneConfig(s.cfg), err
	}
	return cloneConfig(s.cfg), nil
}

// AddRecentFolder prepends a folder path to the recent-folders list and persists it.
func (s *Store) AddRecentFolder(target string) (model.AppConfig, error) {
	cleanTarget := filepath.Clean(strings.TrimSpace(target))
	if cleanTarget == "" || cleanTarget == "." {
		return s.Get(), nil
	}
	cfg := s.Get()
	next := make([]string, 0, len(cfg.RecentFolders)+1)
	next = append(next, cleanTarget)
	next = append(next, cfg.RecentFolders...)
	cfg.RecentFolders = next
	return s.Save(cfg)
}

// AddWhitelist adds a path to the whitelist and persists it.
func (s *Store) AddWhitelist(target string) (model.AppConfig, error) {
	cfg := s.Get()
	cfg.Whitelist = append(cfg.Whitelist, target)
	return s.Save(cfg)
}

// RemoveWhitelist removes a path from the whitelist and persists it.
func (s *Store) RemoveWhitelist(target string) (model.AppConfig, error) {
	cfg := s.Get()
	cleanTarget := filepath.Clean(target)
	filtered := make([]string, 0, len(cfg.Whitelist))
	for _, p := range cfg.Whitelist {
		if filepath.Clean(p) != cleanTarget {
			filtered = append(filtered, p)
		}
	}
	cfg.Whitelist = filtered
	return s.Save(cfg)
}

var (
	sysOnce       sync.Once
	cachedHome    string
	cachedSysBase []string
)

func initSystemProtected() {
	sysOnce.Do(func() {
		var base []string
		if runtime.GOOS == "windows" {
			sysDrive := os.Getenv("SystemDrive")
			if sysDrive == "" {
				sysDrive = "C:"
			}
			sysRoot := sysDrive + `\`
			base = []string{
				filepath.Join(sysRoot, "Windows"),
				filepath.Join(sysRoot, "Program Files"),
				filepath.Join(sysRoot, "Program Files (x86)"),
				filepath.Join(sysRoot, "ProgramData"),
				filepath.Join(sysRoot, "Recovery"),
				filepath.Join(sysRoot, "System Volume Information"),
				filepath.Join(sysRoot, "$Recycle.Bin"),
				filepath.Join(sysRoot, "Boot"),
				filepath.Join(sysRoot, "EFI"),
			}
		} else {
			base = []string{
				"/System",
				"/Library",
				"/Applications",
				"/usr",
				"/bin",
				"/sbin",
				"/etc",
				"/private/etc",
				"/var/db",
				"/var/root",
				"/private/var/db",
				"/private/var/root",
			}
		}
		if home, err := os.UserHomeDir(); err == nil && home != "" {
			cachedHome = filepath.Clean(home)
			base = append(base,
				filepath.Join(cachedHome, ".ssh"),
				filepath.Join(cachedHome, ".gnupg"),
				filepath.Join(cachedHome, ".aws"),
				filepath.Join(cachedHome, ".kube"),
			)
			if runtime.GOOS == "windows" {
				base = append(base,
					filepath.Join(cachedHome, "AppData", "Local", "Microsoft", "Credentials"),
					filepath.Join(cachedHome, "AppData", "Roaming", "Microsoft", "Credentials"),
					filepath.Join(cachedHome, "AppData", "Roaming", "Microsoft", "Protect"),
					filepath.Join(cachedHome, "AppData", "Roaming", "Microsoft", "Crypto"),
					filepath.Join(cachedHome, "AppData", "Local", "Microsoft", "Vault"),
				)
			} else {
				base = append(base, filepath.Join(cachedHome, "Library", "Keychains"))
			}
		}
		cachedSysBase = base
	})
}

// SystemProtectedPrefixes are always guarded against accidental cleanup.
func SystemProtectedPrefixes() []string {
	initSystemProtected()
	out := make([]string, len(cachedSysBase))
	copy(out, cachedSysBase)
	return out
}

type prefixRule struct {
	exact  string
	prefix string
}

// ProtectionMatcher is a precompiled path protection checker for hot scan loops.
type ProtectionMatcher struct {
	caseInsensitive    bool
	home               string
	sysRules           []prefixRule
	userRules          []prefixRule
	bootVolumePrefixes []string
}

// NewProtectionMatcher precompiles system and user whitelist rules once per scan.
func NewProtectionMatcher(whitelist []string) *ProtectionMatcher {
	initSystemProtected()
	ci := runtime.GOOS == "windows"
	m := &ProtectionMatcher{
		caseInsensitive: ci,
		home:            normalizeMatchPath(cachedHome, ci),
		sysRules:        make([]prefixRule, 0, len(cachedSysBase)),
		userRules:       make([]prefixRule, 0, len(whitelist)),
	}
	for _, b := range cachedSysBase {
		m.sysRules = append(m.sysRules, makePrefixRule(b, ci))
	}
	for _, wl := range whitelist {
		if wl == "" {
			continue
		}
		m.userRules = append(m.userRules, makePrefixRule(filepath.Clean(wl), ci))
	}
	if runtime.GOOS == "darwin" {
		m.bootVolumePrefixes = detectBootVolumePrefixes()
	}
	return m
}

func detectBootVolumePrefixes() []string {
	entries, err := os.ReadDir("/Volumes")
	if err != nil {
		return nil
	}
	var prefixes []string
	for _, de := range entries {
		if de.Type()&os.ModeSymlink == 0 {
			continue
		}
		full := filepath.Join("/Volumes", de.Name())
		if dest, err := os.Readlink(full); err == nil && filepath.Clean(dest) == "/" {
			prefixes = append(prefixes, full+"/")
		}
	}
	return prefixes
}

func isMacVolumeRoot(clean string) bool {
	if clean == "/Volumes" {
		return true
	}
	rest, ok := strings.CutPrefix(clean, "/Volumes/")
	return ok && rest != "" && !strings.Contains(rest, "/")
}

var macVolumeMetadataNames = map[string]bool{
	".trashes":                true,
	".spotlight-v100":         true,
	".fseventsd":              true,
	".documentrevisions-v100": true,
	".temporaryitems":         true,
}

func isMacVolumeMetadataPath(clean string) bool {
	rest, ok := strings.CutPrefix(clean, "/Volumes/")
	if !ok {
		return false
	}
	parts := strings.SplitN(rest, "/", 3)
	if len(parts) < 2 || parts[0] == "" {
		return false
	}
	return macVolumeMetadataNames[strings.ToLower(parts[1])]
}

func normalizeMatchPath(p string, caseInsensitive bool) string {
	if caseInsensitive {
		return strings.ToLower(p)
	}
	return p
}

func makePrefixRule(base string, caseInsensitive bool) prefixRule {
	norm := normalizeMatchPath(base, caseInsensitive)
	sep := string(filepath.Separator)
	p := norm
	if !strings.HasSuffix(p, sep) {
		p += sep
	}
	return prefixRule{exact: norm, prefix: p}
}

func isWindowsDriveRoot(p string) bool {
	return len(p) == 3 && ((p[0] >= 'a' && p[0] <= 'z') || (p[0] >= 'A' && p[0] <= 'Z')) && p[1] == ':' && (p[2] == '\\' || p[2] == '/')
}

var windowsVolumeMetadataNames = map[string]bool{
	"$recycle.bin":              true,
	"system volume information": true,
	"recovery":                  true,
}

func isWindowsVolumeMetadataPath(clean string) bool {
	if len(clean) < 4 || clean[1] != ':' || (clean[2] != '\\' && clean[2] != '/') {
		return false
	}
	rest := strings.ReplaceAll(clean[3:], "/", `\`)
	parts := strings.SplitN(rest, `\`, 2)
	if len(parts) == 0 || parts[0] == "" {
		return false
	}
	return windowsVolumeMetadataNames[strings.ToLower(parts[0])]
}

// Check tests whether an already-clean absolute path is protected.
func (m *ProtectionMatcher) Check(clean string) (bool, string) {
	if clean == "" || clean == "/" || clean == `\` || clean == "." || isWindowsDriveRoot(clean) {
		return true, "System root directory is protected"
	}
	if runtime.GOOS == "windows" {
		if isWindowsVolumeMetadataPath(clean) {
			return true, "Protected system or credentials path"
		}
	} else {
		if isMacVolumeRoot(clean) {
			return true, "Volume root directory is protected"
		}
		if isMacVolumeMetadataPath(clean) {
			return true, "Protected system or credentials path"
		}
	}
	target := normalizeMatchPath(clean, m.caseInsensitive)
	effective := target
	for _, bp := range m.bootVolumePrefixes {
		if strings.HasPrefix(target, bp) {
			effective = filepath.Clean("/" + strings.TrimPrefix(target, bp))
			break
		}
	}
	if m.home != "" && effective == m.home {
		return true, "User home directory is protected"
	}
	for _, r := range m.sysRules {
		if effective == r.exact || strings.HasPrefix(effective, r.prefix) {
			return true, "Protected system or credentials path"
		}
	}
	for _, r := range m.userRules {
		if target == r.exact || strings.HasPrefix(target, r.prefix) ||
			effective == r.exact || strings.HasPrefix(effective, r.prefix) {
			return true, "Protected by user whitelist"
		}
	}
	return false, ""
}

// IsPathProtected checks both macOS system guardrails and user whitelist.
func IsPathProtected(target string, whitelist []string) (bool, string) {
	return NewProtectionMatcher(whitelist).Check(filepath.Clean(target))
}
