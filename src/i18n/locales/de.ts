import { baseName, type Messages } from "../types";

export const de: Messages = {
  clean: "Bereinigen",
  organize: "Ordnen",
  selectAll: "Alle wählen",
  clearSel: "Leeren",
  wheelTitle: "Inaktivitäts-Heatmap",
  wheelHint: "Klicken oder ziehen",
  all: "Alle",
  safe: "Sicher",
  review: "Prüfen",
  dupes: "Duplik.",
  largeFiles: "Groß",
  selectSafe: (n) => `Sichere (${n})`,
  searchPlaceholder: "Name oder .ext filtern…",
  searchToggle: "Dateien suchen",
  sortSize: "Größe",
  sortOldest: "Älteste",
  sortToggle: "Sortierung wechseln",
  systemCaches: "macOS-Caches",
  systemCachesSub: "App-Caches · Xcode · npm / Homebrew",
  largeFileShare: (pct) => `${pct} des Ordners`,
  clearGoLarge: "Große Dateien ansehen",
  selectedSub: (n, total) => `${n} gewählt · ${total} gesamt`,
  orgSub: (g) => `${g} Ordner · widerrufbar`,
  wheelDays: (d) => (d === 0 ? "Alle" : d >= 365 ? "≥ 1J" : `≥ ${d}T`),
  wheelSummary: (n, sz) => `${n} · ${sz}`,
  wheelHoverDate: (dt, ago, n, sz) =>
    n > 0 ? `${dt} (${ago}T) · ${n} · ${sz}` : `${dt} (${ago}T) · 0`,
  wheelHoverOlder: (minD, maxD, n, sz) =>
    n > 0
      ? `${minD === maxD ? `${minD}T` : `${minD}–${maxD}T`} · ${n} · ${sz}`
      : `1J+ · 0`,
  wheelPreset: (d) => (d === 0 ? "Alle" : d >= 365 ? "1J+" : `${d}T`),
  heat1y: "1J",
  heat6m: "6M",
  heatLess: "Wen.",
  heatMore: "Mehr",
  daysIdle: (d) => (d <= 0 ? "Heute" : `${d} T. inaktiv`),
  created: "Erstellt",
  modified: "Geändert",
  accessed: "Geöffnet",
  daysAgo: (d) => (d <= 0 ? "Heute" : d === 1 ? "Gestern" : `vor ${d} T.`),
  quickLook: "Übersicht",
  quickLookShortcut: "Leertaste",
  finder: "Finder",
  protect: "Schützen",
  toggleDetails: "Details umschalten",
  remove: "Entfernen",
  reviewBtn: (n) => `Prüfen (${n})`,
  closeList: "Ausblenden",
  moveTrash: "In Papierkorb",
  confirmTrash: (n) => `Verschieben (${n})`,
  movingProg: (done, tot) => `In Papierkorb ${done} / ${tot}…`,
  orgProg: (done, tot) => `Ordnen ${done} / ${tot}…`,
  cancel: "Abbrechen",
  tCanceled: "Vorgang abgebrochen",
  drawerTitle: "Nur in macOS-Papierkorb · Zurücklegen möglich",
  blockedTag: "Geschützt",
  orgStrategyTitle: "Strategie · Vorschau",
  orgStat: (files, folders) => `${files} Dateien → ${folders} Ordner`,
  byType: "Nach Typ",
  byDate: "Nach Datum",
  hybrid: "Hybrid",
  orgHint: "Ordner klicken für Vorschau",
  undoLast: "Rückgängig",
  orgFooterNote: "Schutzliste & .app ausgenommen",
  applyOrg: "Anwenden",
  filesCount: (n) => `${n} Dateien`,
  moreFiles: (n) => `+ ${n} weitere Dateien`,
  showLess: "Weniger",
  orgSelectedNote: (a, b) => (a === b ? `${b} Dateien` : `${a} von ${b} Dateien`),
  orgEmptyTitle: "Bereits ordentlich",
  orgEmptySub: (skipped) => `Keine losen Dateien gefunden (${skipped} übersprungen).`,
  pickFolder: "Ordner wählen…",
  rescan: "Neu scannen",
  quickFolders: {
    downloads: "Downloads",
    desktop: "Schreibtisch",
    documents: "Dokumente",
    pictures: "Bilder",
  },
  scanningStatus: (files, bytes) => `${files} Dateien gescannt · ${bytes}`,
  hashingStatus: "Duplikat-Hashes werden geprüft…",
  dialogPickTitle: "Ordner zur Analyse wählen",
  dialogPickMessage: "Sift scannt schreibgeschützt und löscht Dateien niemals endgültig.",
  dialogPickBtn: "Analysieren",
  dialogWhitelistTitle: "Ordner zur Schutzliste hinzufügen",
  dialogWhitelistBtn: "Schützen",
  obTitle: "Ordner hierher ziehen",
  obSub: "Analysiert Größen, Inaktivität und Duplikate und ordnet lose Dateien sicher ein.",
  obPick: "Ordner wählen…",
  obQuickTitle: "Schnellstart",
  obSafeFoot: "Nur-Lese-Scan · Verschiebt nur in den macOS-Papierkorb",
  clearTitle: "Alles sauber",
  clearSub: (d) =>
    d > 0
      ? `Kein inaktiver Ballast älter als ${d} Tage gefunden.`
      : "Dieser Ordner ist sauber – kein Ballast erkannt.",
  clearResetWheel: "Alle zeigen (0T)",
  clearGoOrg: "Ordnen testen",
  back: "Zurück",
  settingsTitle: "Einstellungen",
  reset: "Zurücksetzen",
  done: "Fertig",
  settingsSavedNote: "Lokal gespeichert · sofort aktiv",
  secGeneral: "Allgemein & Sicherheit",
  langLabel: "Sprache",
  langSystem: (name) => `System (${name})`,
  appearLabel: "Erscheinungsbild",
  auto: "Auto",
  light: "Hell",
  dark: "Dunkel",
  delPolicy: ["Löschrichtlinie", "Löscht nie endgültig; nutzt immer den Papierkorb"],
  trashOnly: "Nur Papierkorb",
  secRules: "Analyseregeln",
  secInstant: "Sofort",
  rInstaller: ["Alte Installer", ".dmg / .pkg / .xip Inaktivität (Tage)"],
  rBuild: ["Inaktive Build-Caches", "node_modules / target / .next"],
  rShot: ["Alte Screenshots", "Screenshots & Aufnahmen (Tage)"],
  rStale: ["Alte große Dateien", "Tage ohne Änderung & Zugriff"],
  rLarge: ["Große Dateien ab", "Dateien über dieser Größe markieren"],
  rDup: ["Min. Duplikatgröße", "Kleine Dateien für schnelles Hashing überspringen"],
  rHidden: ["Versteckte Dateien", ".DS_Store & ._* werden stets erkannt"],
  unitDays: "T",
  secWhitelist: (n) => `Schutzliste (${n})`,
  addFolder: "Hinzufügen",
  wlEmpty: "Noch keine Pfade. Fahre über eine Zeile und klicke das Schild-Symbol.",
  wlBuiltin: "Systemschutz: /System · ~/.ssh · Keychains",
  wlEnabled: "Aktiv",
  categories: {
    installer: "Alter Installer",
    build_cache: "Build-Cache",
    app_cache: "App-Cache",
    dev_cache: "Dev-Cache",
    app_log: "App-Logs",
    temp_log: "macOS-Reste",
    stale_large: "Große Datei",
    old_screenshot: "Alter Screenshot",
    duplicate: "Duplikat",
    empty_dir: "Leerer Ordner",
  },
  badgeRebuildable: "Neu erzeugbar",
  badgeHasCopy: "Original da",
  badgeSafe: "Sicher",
  badgeCheck: "Prüfen",
  keptPrefix: "Behalten",
  explainCandidate: (item) => {
    switch (item.category) {
      case "build_cache":
        return item.safety === "safe"
          ? `Wiederherstellbarer Build-/Abhängigkeitsordner (${item.name}), seit ${item.ageDaysModified} Tagen unberührt. Kann sicher in den Papierkorb.`
          : `Großer Build-Cache (${item.name}), vor ${item.ageDaysModified} T. geändert. Über Paketmanager jederzeit neu erstellbar.`;
      case "duplicate": {
        const keep = baseName(item.relatedKeepPath);
        return keep
          ? `Bitgenaue SHA-256-Kopie von „${keep}“. Das Original bleibt unberührt.`
          : "Bitgenaue SHA-256-Kopie. Kann sicher entfernt werden, während das Original bleibt.";
      }
      case "installer":
        return item.safety === "safe"
          ? `Übrig gebliebener macOS-Installer, seit ${item.ageDaysModified} Tagen ungenutzt. Nach Installation meist sicher entfernbar.`
          : `Neuerer Installer oder Archiv (${item.ageDaysModified} T. alt). Vor dem Entfernen kurz prüfen.`;
      case "temp_log":
        return item.name === ".DS_Store" || item.name.startsWith("._")
          ? "Automatische macOS-Finder-Metadaten / AppleDouble-Cache. Sicher entfernbar."
          : `Temporäre Datei, unvollständiger Download oder Log (vor ${item.ageDaysModified} T. geändert).`;
      case "old_screenshot":
        return `Screenshot oder Aufnahme, vor ${item.ageDaysCreated} T. erstellt, zuletzt vor ${item.ageDaysAccessed} T. geöffnet.`;
      case "stale_large":
        return `Große Datei, seit ${item.ageDaysModified} T. unverändert und vor ${item.ageDaysAccessed} T. geöffnet. Mit Leertaste kurz prüfen.`;
      case "app_cache":
        return `Benutzer-App-Cache (${item.name}), zuletzt vor ${item.ageDaysModified} T. geändert. Wird bei Bedarf automatisch neu angelegt.`;
      case "dev_cache":
        return item.safety === "safe"
          ? `Entwickler-Build- oder Paket-Cache (${item.name}), seit ${item.ageDaysModified} T. unberührt. Sicher in den Papierkorb.`
          : `Großes Entwickler-Archiv oder Modell-Cache (${item.name}). Vor dem Entfernen kurz prüfen.`;
      case "app_log":
        return `App-Diagnose- oder Laufzeit-Logs (${item.name}), vor ${item.ageDaysModified} T. aktualisiert. Sicher entfernbar.`;
      case "empty_dir":
        return `Leerer Ordner ohne Änderungen seit ${item.ageDaysModified} Tagen.`;
      default:
        return `Zuletzt geändert vor ${item.ageDaysModified} Tagen.`;
    }
  },
  tScanDone: (files, sz) => `${files} Dateien gescannt · ${sz} freigebbar`,
  tTrashed: (n, sz) => `${n} Objekte (${sz}) in den Papierkorb bewegt`,
  tProtected: (name) => `„${name}“ zur Schutzliste hinzugefügt`,
  tSaved: "Einstellungen gespeichert",
  tReset: "Standardregeln wiederhergestellt",
  tOrgDone: (n) => `${n} Dateien sicher geordnet`,
  tUndoDone: (n) => `${n} Dateien wiederhergestellt`,
  tSelectAll: (n) => `${n} Objekte ausgewählt`,
  recentFolders: "Zuletzt verwendet",
  removeFromBatch: "Aus Auswahl entfernen",
  tTrashedPartial: (trashed, failed, sz) =>
    `${trashed} Objekte (${sz}) im Papierkorb · ${failed} fehlgeschlagen`,
  trashFailedTitle: (n) => `${n} Objekte konnten nicht bewegt werden`,
  dismiss: "Schließen",
  orgIncludeDirs: "Ordner einschließen",
  orgToggleGroup: (folder) => `Alle in ${folder} umschalten`,
  undoDetail: (folder, count) => `Letzte: ${folder} (${count} Dateien)`,
  dupGroupMeta: (copies, sz) => `${copies} Kopien · ${sz} freigebbar`,
  dupKeep: "Behalten",
  dupKeepThis: "Diese behalten",
  winMinimize: "Minimieren",
  winMaximize: "Maximieren",
  winRestore: "Wiederherstellen",
  winClose: "Schließen",
  winQuickClean: "C: Schnellreinigung",
  winQuickCleanSub: "Temp-Dateien, Browser- & Dev-Caches, Installer",
  explorer: "Explorer",
};
