package watcher

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"os"
	"path"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"time"

	"sift/internal/config"
	"sift/internal/model"
	"sift/internal/organizer"
)

// EventOp identifies the filesystem operation observed by a directory watch stream.
type EventOp string

const (
	OpCreate EventOp = "create"
	OpWrite  EventOp = "write"
	OpRemove EventOp = "remove"
	OpRename EventOp = "rename"
)

// FileEvent represents a relative change event produced by a Stream.
type FileEvent struct {
	Op    EventOp
	Path  string
	IsDir bool
}

// Stream yields batches of relative file change events until closed or errored.
type Stream interface {
	Next(ctx context.Context) ([]FileEvent, error)
	Close() error
}

// WatchFactory creates a non-recursive watch Stream for root.
type WatchFactory func(ctx context.Context, root string, ignore func(relPath string, isDir bool) bool) (Stream, error)

// Options configures a background folder watch Manager.
type Options struct {
	DataDir           string
	GetConfig         func() model.AppConfig
	Organizer         *organizer.Service
	WatchFactory      WatchFactory
	OnStatusChange    func(model.WatchStatusSnapshot)
	OnActivity        func(model.WatchActivityEntry)
	OpenAtLogin       func() bool
	EffectiveLanguage func(model.AppConfig) string
	ProbeInterval     time.Duration
	DelayUnit         time.Duration
}

type ruleRunner struct {
	rule   model.WatchRule
	cancel context.CancelFunc
	done   chan struct{}
}

type pendingItem struct {
	path     string
	deadline time.Time
	retries  int
}

// Manager runs per-folder background watchers and executes auto-organize / notify rules.
type Manager struct {
	mu                sync.Mutex
	historyPath       string
	getConfig         func() model.AppConfig
	org               *organizer.Service
	watchFactory      WatchFactory
	onStatusChange    func(model.WatchStatusSnapshot)
	onActivity        func(model.WatchActivityEntry)
	openAtLogin       func() bool
	effectiveLanguage func(model.AppConfig) string
	probeInterval     time.Duration
	delayUnit         time.Duration

	closed    bool
	paused    bool
	runners   map[string]*ruleRunner
	statuses  map[string]model.WatchRuleStatus
	pending   map[string]map[string]*pendingItem // ruleID -> cleanPath -> pendingItem
	selfMoves map[string]time.Time
	history   []model.WatchActivityEntry
}

const (
	maxHistoryEntries = 100
	maxStabilityRetry = 12
	selfMoveTTL       = 3 * time.Second
)

var tempSuffixes = []string{
	".crdownload",
	".part",
	".download",
	".opdownload",
	".tmp",
	".temp",
	".aria2",
	".!qb",
	".partial",
	".filepart",
	".utpart",
	".bc!",
	".dwl",
	".swp",
	".swo",
	".lock",
}

var osMetadataNames = map[string]bool{
	".ds_store":  true,
	"thumbs.db":  true,
	"desktop.ini": true,
	".localized": true,
}

// IsTemporaryFile reports whether a filename represents an incomplete download, lockfile, or OS metadata file.
func IsTemporaryFile(name string) bool {
	base := filepath.Base(strings.TrimSpace(name))
	if base == "" || base == "." {
		return true
	}
	lower := strings.ToLower(base)
	if osMetadataNames[lower] {
		return true
	}
	if strings.HasPrefix(lower, "~$") || strings.HasPrefix(lower, ".~") {
		return true
	}
	for _, sfx := range tempSuffixes {
		if strings.HasSuffix(lower, sfx) {
			return true
		}
	}
	return false
}

// NewManager creates a watch Manager storing recent auto-organize history under opts.DataDir.
func NewManager(opts Options) *Manager {
	probe := opts.ProbeInterval
	if probe <= 0 {
		probe = 500 * time.Millisecond
	}
	delayUnit := opts.DelayUnit
	if delayUnit <= 0 {
		delayUnit = time.Second
	}
	m := &Manager{
		historyPath:       filepath.Join(opts.DataDir, "auto_organize_history.json"),
		getConfig:         opts.GetConfig,
		org:               opts.Organizer,
		watchFactory:      opts.WatchFactory,
		onStatusChange:    opts.OnStatusChange,
		onActivity:        opts.OnActivity,
		openAtLogin:       opts.OpenAtLogin,
		effectiveLanguage: opts.EffectiveLanguage,
		probeInterval:     probe,
		delayUnit:         delayUnit,
		runners:           make(map[string]*ruleRunner),
		statuses:          make(map[string]model.WatchRuleStatus),
		pending:           make(map[string]map[string]*pendingItem),
		selfMoves:         make(map[string]time.Time),
		history:           make([]model.WatchActivityEntry, 0),
	}
	_ = m.loadHistory()
	return m
}

// Sync reconciles running OS folder watchers with cfg.Watch.
func (m *Manager) Sync(cfg model.AppConfig) {
	m.mu.Lock()
	if m.closed {
		m.mu.Unlock()
		return
	}
	m.paused = cfg.Watch.Paused

	desired := make(map[string]model.WatchRule, len(cfg.Watch.Rules))
	nextStatuses := make(map[string]model.WatchRuleStatus, len(cfg.Watch.Rules))
	for _, r := range cfg.Watch.Rules {
		prev := m.statuses[r.ID]
		st := model.WatchRuleStatus{
			RuleID:      r.ID,
			Path:        r.Path,
			LastEventAt: prev.LastEventAt,
		}
		if !cfg.Watch.Paused && r.Enabled {
			if protected, note := config.IsPathProtected(r.Path, cfg.Whitelist); protected {
				st.LastError = note
			} else {
				desired[r.ID] = r
				st.Active = prev.Active
				st.PendingCount = len(m.pending[r.ID])
				st.LastError = prev.LastError
			}
		}
		nextStatuses[r.ID] = st
	}
	m.statuses = nextStatuses

	var toStop []*ruleRunner
	for id, rr := range m.runners {
		want, ok := desired[id]
		if !ok || !sameWatchRule(rr.rule, want) {
			delete(m.runners, id)
			delete(m.pending, id)
			rr.cancel()
			toStop = append(toStop, rr)
		}
	}

	var toStart []struct {
		rule model.WatchRule
		ctx  context.Context
		rr   *ruleRunner
	}
	if m.watchFactory != nil {
		for id, want := range desired {
			if _, exists := m.runners[id]; exists {
				continue
			}
			ctx, cancel := context.WithCancel(context.Background())
			rr := &ruleRunner{
				rule:   want,
				cancel: cancel,
				done:   make(chan struct{}),
			}
			m.runners[id] = rr
			toStart = append(toStart, struct {
				rule model.WatchRule
				ctx  context.Context
				rr   *ruleRunner
			}{rule: want, ctx: ctx, rr: rr})
		}
	}
	m.mu.Unlock()

	for _, rr := range toStop {
		<-rr.done
	}
	for _, item := range toStart {
		go m.runRule(item.ctx, item.rule, item.rr)
	}
	m.emitStatus()
}

func sameWatchRule(a, b model.WatchRule) bool {
	return a.ID == b.ID &&
		a.Path == b.Path &&
		a.Enabled == b.Enabled &&
		a.Strategy == b.Strategy &&
		a.Mode == b.Mode &&
		a.OrganizeDirs == b.OrganizeDirs &&
		a.IncludeHidden == b.IncludeHidden &&
		a.DelaySeconds == b.DelaySeconds
}

func (m *Manager) runRule(ctx context.Context, rule model.WatchRule, rr *ruleRunner) {
	defer close(rr.done)

	if info, err := os.Stat(rule.Path); err != nil || !info.IsDir() {
		msg := "folder unavailable"
		if err != nil {
			msg = err.Error()
		}
		m.setRuleStatus(rule.ID, false, 0, msg, "")
		return
	}

	ignore := func(relPath string, isDir bool) bool {
		if relPath == "" || relPath == "." {
			return false
		}
		base := path.Base(relPath)
		if IsTemporaryFile(base) {
			return true
		}
		if strings.HasPrefix(base, ".") && !rule.IncludeHidden {
			return true
		}
		if isDir && organizer.IsSystemOrOrganizedFolder(base) {
			return true
		}
		return false
	}

	stream, err := m.watchFactory(ctx, rule.Path, ignore)
	if err != nil {
		if ctx.Err() == nil {
			m.setRuleStatus(rule.ID, false, 0, err.Error(), "")
		}
		return
	}
	defer func() {
		_ = stream.Close()
	}()

	m.setRuleStatus(rule.ID, true, 0, "", "")

	type streamBatch struct {
		events []FileEvent
		err    error
	}
	batchCh := make(chan streamBatch, 8)
	go func() {
		for {
			evs, err := stream.Next(ctx)
			select {
			case batchCh <- streamBatch{events: evs, err: err}:
			case <-ctx.Done():
				return
			}
			if err != nil {
				return
			}
		}
	}()

	delay := time.Duration(rule.DelaySeconds) * m.delayUnit
	if delay <= 0 {
		delay = 5 * m.delayUnit
	}

	pending := make(map[string]*pendingItem)
	notified := make(map[string]int64)
	timer := time.NewTimer(time.Hour)
	if !timer.Stop() {
		select {
		case <-timer.C:
		default:
		}
	}
	defer timer.Stop()

	resetTimer := func() {
		if !timer.Stop() {
			select {
			case <-timer.C:
			default:
			}
		}
		var earliest time.Time
		for _, item := range pending {
			if earliest.IsZero() || item.deadline.Before(earliest) {
				earliest = item.deadline
			}
		}
		if !earliest.IsZero() {
			wait := time.Until(earliest)
			if wait < time.Millisecond {
				wait = time.Millisecond
			}
			timer.Reset(wait)
		}
		m.updatePendingCount(rule.ID, len(pending))
	}

	for {
		select {
		case <-ctx.Done():
			m.updatePendingCount(rule.ID, 0)
			return

		case batch := <-batchCh:
			if batch.err != nil {
				if ctx.Err() == nil {
					errMsg := batch.err.Error()
					if errors.Is(batch.err, io.EOF) {
						errMsg = "watched folder is no longer available"
					}
					m.setRuleStatus(rule.ID, false, 0, errMsg, "")
				}
				return
			}

			now := time.Now()
			touched := false
			for _, ev := range batch.events {
				rel := strings.TrimPrefix(filepath.ToSlash(ev.Path), "./")
				if rel == "" || rel == "." || strings.Contains(rel, "/") {
					continue
				}
				base := path.Base(rel)
				fullPath := filepath.Clean(filepath.Join(rule.Path, filepath.FromSlash(rel)))
				switch ev.Op {
				case OpRemove:
					if _, exists := pending[fullPath]; exists {
						delete(pending, fullPath)
						touched = true
					}
					delete(notified, fullPath)
				case OpCreate, OpWrite, OpRename:
					if IsTemporaryFile(base) {
						continue
					}
					if strings.HasPrefix(base, ".") && !rule.IncludeHidden {
						continue
					}
					if m.isRecentSelfMove(fullPath) {
						continue
					}
					pending[fullPath] = &pendingItem{
						path:     fullPath,
						deadline: now.Add(delay),
					}
					touched = true
				}
			}
			if touched {
				m.touchRuleEvent(rule.ID, len(pending))
				resetTimer()
			}

		case <-timer.C:
			now := time.Now()
			var due []*pendingItem
			for _, item := range pending {
				if !item.deadline.After(now) {
					due = append(due, item)
				}
			}
			sort.Slice(due, func(i, j int) bool {
				return due[i].path < due[j].path
			})

			for _, item := range due {
				delete(pending, item.path)
				stable, modUnix, missing := m.waitForStability(ctx, item.path)
				if ctx.Err() != nil {
					return
				}
				if missing {
					continue
				}
				if !stable {
					if item.retries < maxStabilityRetry {
						item.retries++
						item.deadline = time.Now().Add(delay)
						pending[item.path] = item
					}
					continue
				}
				m.processSettledItem(rule, item.path, modUnix, notified)
			}
			resetTimer()
		}
	}
}

func (m *Manager) waitForStability(ctx context.Context, targetPath string) (stable bool, modUnix int64, missing bool) {
	if IsTemporaryFile(filepath.Base(targetPath)) {
		return false, 0, true
	}
	fi1, err := os.Lstat(targetPath)
	if err != nil || fi1.Mode()&os.ModeSymlink != 0 {
		return false, 0, true
	}

	sleep := time.NewTimer(m.probeInterval)
	defer sleep.Stop()
	select {
	case <-ctx.Done():
		return false, 0, true
	case <-sleep.C:
	}

	fi2, err := os.Lstat(targetPath)
	if err != nil || fi2.Mode()&os.ModeSymlink != 0 {
		return false, 0, true
	}
	same := fi1.Size() == fi2.Size() && fi1.ModTime().Equal(fi2.ModTime()) && fi1.Mode() == fi2.Mode()
	return same, fi2.ModTime().UnixNano(), false
}

func (m *Manager) processSettledItem(rule model.WatchRule, fullPath string, modUnix int64, notified map[string]int64) {
	if m.getConfig == nil || m.org == nil {
		return
	}
	cfg := m.getConfig()
	if cfg.Watch.Paused {
		return
	}

	var liveRule *model.WatchRule
	for i := range cfg.Watch.Rules {
		if cfg.Watch.Rules[i].ID == rule.ID {
			liveRule = &cfg.Watch.Rules[i]
			break
		}
	}
	if liveRule == nil || !liveRule.Enabled {
		return
	}
	if m.isRecentSelfMove(fullPath) {
		return
	}

	lang := cfg.Language
	if m.effectiveLanguage != nil {
		lang = m.effectiveLanguage(cfg)
	}
	req := model.OrganizeRequest{
		RootPath:      liveRule.Path,
		Strategy:      liveRule.Strategy,
		IncludeHidden: liveRule.IncludeHidden,
		OrganizeDirs:  liveRule.OrganizeDirs,
		Language:      lang,
	}

	if liveRule.Mode == "notify" {
		targetRel, eligible := m.org.CheckSingleItemEligible(liveRule.Path, fullPath, req, cfg)
		if !eligible {
			return
		}
		if prevMod, seen := notified[fullPath]; seen && prevMod == modUnix {
			return
		}
		notified[fullPath] = modUnix

		entry := model.WatchActivityEntry{
			ID:         randomID(),
			RuleID:     liveRule.ID,
			RootPath:   liveRule.Path,
			Mode:       "notify",
			SourcePath: fullPath,
			SourceName: filepath.Base(fullPath),
			TargetRel:  targetRel,
			Timestamp:  time.Now().Format(time.RFC3339),
		}
		m.recordActivity(entry)
		return
	}

	entry, moved, err := m.org.OrganizeSingleItem(liveRule.Path, fullPath, req, cfg)
	if err != nil {
		m.setRuleError(liveRule.ID, err.Error())
		return
	}
	if !moved {
		return
	}
	entry.RuleID = liveRule.ID
	m.markSelfMove(entry.SourcePath, entry.TargetPath)
	m.recordActivity(entry)
}

func (m *Manager) markSelfMove(paths ...string) {
	now := time.Now()
	cutoff := now.Add(-selfMoveTTL)
	m.mu.Lock()
	for k, ts := range m.selfMoves {
		if ts.Before(cutoff) {
			delete(m.selfMoves, k)
		}
	}
	for _, p := range paths {
		if p != "" {
			m.selfMoves[filepath.Clean(p)] = now
		}
	}
	m.mu.Unlock()
}

func (m *Manager) isRecentSelfMove(p string) bool {
	cp := filepath.Clean(p)
	m.mu.Lock()
	ts, ok := m.selfMoves[cp]
	if ok && time.Since(ts) > selfMoveTTL {
		delete(m.selfMoves, cp)
		ok = false
	}
	m.mu.Unlock()
	return ok
}

func (m *Manager) setRuleStatus(ruleID string, active bool, pendingCount int, lastError, lastEventAt string) {
	m.mu.Lock()
	if st, ok := m.statuses[ruleID]; ok {
		st.Active = active
		st.PendingCount = pendingCount
		st.LastError = lastError
		if lastEventAt != "" {
			st.LastEventAt = lastEventAt
		}
		m.statuses[ruleID] = st
	}
	m.mu.Unlock()
	m.emitStatus()
}

func (m *Manager) setRuleError(ruleID, errMsg string) {
	m.mu.Lock()
	if st, ok := m.statuses[ruleID]; ok {
		st.LastError = errMsg
		m.statuses[ruleID] = st
	}
	m.mu.Unlock()
	m.emitStatus()
}

func (m *Manager) touchRuleEvent(ruleID string, pendingCount int) {
	m.mu.Lock()
	if st, ok := m.statuses[ruleID]; ok {
		st.PendingCount = pendingCount
		st.LastEventAt = time.Now().Format(time.RFC3339)
		st.LastError = ""
		m.statuses[ruleID] = st
	}
	m.mu.Unlock()
	m.emitStatus()
}

func (m *Manager) updatePendingCount(ruleID string, count int) {
	m.mu.Lock()
	changed := false
	if st, ok := m.statuses[ruleID]; ok && st.PendingCount != count {
		st.PendingCount = count
		m.statuses[ruleID] = st
		changed = true
	}
	m.mu.Unlock()
	if changed {
		m.emitStatus()
	}
}

func (m *Manager) recordActivity(entry model.WatchActivityEntry) {
	m.mu.Lock()
	m.history = append([]model.WatchActivityEntry{entry}, m.history...)
	if len(m.history) > maxHistoryEntries {
		m.history = m.history[:maxHistoryEntries]
	}
	_ = m.saveHistoryLocked()
	m.mu.Unlock()

	if m.onActivity != nil {
		m.onActivity(entry)
	}
	m.emitStatus()
}

// UndoActivity reverses an auto-organized move recorded in activity history.
func (m *Manager) UndoActivity(id string) (model.WatchActivityEntry, error) {
	if m.org == nil {
		return model.WatchActivityEntry{}, fmt.Errorf("organizer service unavailable")
	}
	m.mu.Lock()
	idx := -1
	var target model.WatchActivityEntry
	for i := range m.history {
		if m.history[i].ID == id {
			idx = i
			target = m.history[i]
			break
		}
	}
	m.mu.Unlock()

	if idx < 0 {
		return model.WatchActivityEntry{}, fmt.Errorf("activity entry not found")
	}
	if target.Mode != "auto" {
		return model.WatchActivityEntry{}, fmt.Errorf("only automatic moves can be undone")
	}
	if target.Undone {
		return target, nil
	}

	m.markSelfMove(target.SourcePath, target.TargetPath)
	if err := m.org.UndoSingleMove(target); err != nil {
		return model.WatchActivityEntry{}, err
	}

	m.mu.Lock()
	if idx < len(m.history) && m.history[idx].ID == id {
		m.history[idx].Undone = true
		target = m.history[idx]
		_ = m.saveHistoryLocked()
	}
	m.mu.Unlock()

	m.emitStatus()
	return target, nil
}

// UndoLatestAuto reverses the most recent non-undone automatic move.
func (m *Manager) UndoLatestAuto() (model.WatchActivityEntry, error) {
	m.mu.Lock()
	var id string
	for _, item := range m.history {
		if item.Mode == "auto" && !item.Undone {
			id = item.ID
			break
		}
	}
	m.mu.Unlock()
	if id == "" {
		return model.WatchActivityEntry{}, fmt.Errorf("no automatic organization action to undo")
	}
	return m.UndoActivity(id)
}

// ClearActivity removes all recorded auto-organize activity entries.
func (m *Manager) ClearActivity() model.WatchStatusSnapshot {
	m.mu.Lock()
	m.history = make([]model.WatchActivityEntry, 0)
	_ = m.saveHistoryLocked()
	m.mu.Unlock()

	snap := m.Snapshot(m.isOpenAtLogin())
	if m.onStatusChange != nil {
		m.onStatusChange(snap)
	}
	return snap
}

// Snapshot returns a point-in-time view of watcher states and recent activity.
func (m *Manager) Snapshot(openAtLogin bool) model.WatchStatusSnapshot {
	var cfg model.AppConfig
	if m.getConfig != nil {
		cfg = m.getConfig()
	}

	m.mu.Lock()
	defer m.mu.Unlock()

	rules := make([]model.WatchRuleStatus, 0, len(cfg.Watch.Rules))
	activeCount := 0
	for _, r := range cfg.Watch.Rules {
		st, ok := m.statuses[r.ID]
		if !ok {
			st = model.WatchRuleStatus{RuleID: r.ID, Path: r.Path}
		}
		if st.Active && !m.paused && r.Enabled {
			activeCount++
		}
		rules = append(rules, st)
	}
	historyCopy := append([]model.WatchActivityEntry{}, m.history...)
	return model.WatchStatusSnapshot{
		Paused:         m.paused,
		ActiveCount:    activeCount,
		OpenAtLogin:    openAtLogin,
		Rules:          rules,
		RecentActivity: historyCopy,
	}
}

// Close stops all running folder watchers and waits for clean shutdown.
func (m *Manager) Close() {
	m.mu.Lock()
	if m.closed {
		m.mu.Unlock()
		return
	}
	m.closed = true
	toStop := make([]*ruleRunner, 0, len(m.runners))
	for _, rr := range m.runners {
		rr.cancel()
		toStop = append(toStop, rr)
	}
	m.runners = make(map[string]*ruleRunner)
	m.mu.Unlock()

	for _, rr := range toStop {
		<-rr.done
	}
}

func (m *Manager) isOpenAtLogin() bool {
	if m.openAtLogin != nil {
		return m.openAtLogin()
	}
	return false
}

func (m *Manager) emitStatus() {
	if m.onStatusChange == nil {
		return
	}
	m.onStatusChange(m.Snapshot(m.isOpenAtLogin()))
}

func (m *Manager) loadHistory() error {
	data, err := os.ReadFile(m.historyPath)
	if err != nil {
		return err
	}
	var entries []model.WatchActivityEntry
	if err := json.Unmarshal(data, &entries); err != nil {
		return err
	}
	if len(entries) > maxHistoryEntries {
		entries = entries[:maxHistoryEntries]
	}
	m.history = entries
	return nil
}

func (m *Manager) saveHistoryLocked() error {
	if err := os.MkdirAll(filepath.Dir(m.historyPath), 0o755); err != nil {
		return err
	}
	data, err := json.MarshalIndent(m.history, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(m.historyPath, data, 0o644)
}

func randomID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}
