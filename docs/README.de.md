<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Sift-App-Symbol">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  Ein kompaktes, natives Desktop-Werkzeug für macOS, Windows und Linux zum Analysieren, Bereinigen und Organisieren von Ordnern – ohne jemals Benutzerdateien dauerhaft zu löschen.
</p>

<p align="center">
  <a href="https://github.com/helson-lin/sift/actions/workflows/ci.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/helson-lin/sift/actions/workflows/release.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/release.yml/badge.svg" alt="Release"></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="Platforms: macOS, Windows, Linux">
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License"></a>
</p>

<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <strong>Deutsch</strong> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.es.md">Español</a>
</p>

Sift kombiniert eine Go-Dateisystem-Engine mit einer React-Oberfläche in einem nativen [MyGo](https://github.com/egoist/mygo)-Fenster. Alle Scans laufen lokal ab, erklären die Speicherbelegung, empfehlen konservative Bereinigungskandidaten, überwachen optional Ordner für automatische Hintergrundorganisation und zeigen vor jeder Änderung eine vollständige Vorschau an.

<p align="center">
  <img src="assets/demo.gif" width="420" alt="Sift-Demo">
</p>

## Download & Installation

Vorgefertigte Pakete für **macOS**, **Windows** und **Linux** werden automatisch unter [GitHub Releases](https://github.com/helson-lin/sift/releases) veröffentlicht:

| Plattform | Architekturen | Pakete |
|---|---|---|
| **macOS** | Universal (`arm64` + `amd64`) | `sift-<version>.dmg` |
| **Windows** | `amd64`, `arm64` | `sift-setup-<version>-<arch>.exe` (NSIS-Installer), `sift-<version>-windows-<arch>-portable.zip` |
| **Linux** | `amd64`, `arm64` | `.deb`, `.rpm`, `.tar.gz` (mit `install.sh`) |

> **Hinweis für Linux:** `.deb`- und `.rpm`-Pakete deklarieren GTK- und WebKitGTK-Abhängigkeiten automatisch. Beim direkten Start aus dem `.tar.gz`-Archiv müssen GTK 3 und WebKitGTK (`webkit2gtk-4.1`) installiert sein.

## Funktionen

- **Laufwerksorientierter Start & Smart-Checkup** — zeigt eingebundene Laufwerke mit Kapazitätsleisten, Ein-Klick-Smart-Checkup (kuratierte Caches + häufig genutzte Benutzerordner), Tiefenscan (`~`), Schnellzugriffe und zuletzt verwendete Ordner.
- **Ordnerübersicht & Inaktivitäts-Heatmap** — Datei- und Ordneranzahl, Gesamtgröße, Typverteilung, Größe direkter Unterordner sowie eine interaktive 6-Monats-/1-Jahres-Heatmap.
- **Konservative Bereinigungsempfehlungen** — Installer, veraltete Dateien, Screenshots, temporäre Dateien, leere Ordner und Build-Artefakte werden als `safe` oder `review` eingestuft.
- **Duplikaterkennung** — Größen-Gruppierung, Stichproben-Hashing und vollständige SHA-256-Prüfung erkennen identische Dateien ohne unnötige Lesezugriffe.
- **Suche nach großen Dateien** — listet die größten ungeschützten Dateien im gewählten Bereich auf.
- **Plattformspezifische Schnellbereinigung** — kuratierter Benutzer-/Entwickler-Cache-Scan unter macOS (ohne kritische Apple-Pfade) und C-Laufwerk-Schnellbereinigung unter Windows.
- **Nur in den Papierkorb** — ausgewählte Elemente werden vorab geprüft und über die native Papierkorb-API verschoben, niemals dauerhaft gelöscht.
- **Ordnerorganisation & Rückgängigmachen** — Vorschau nach Typ (`by_type`), Datum (`by_date`) oder Hybrid-Strategie (`hybrid`); unterstützt Unterordner, Einzeldatei-Ausschlüsse, kollisionssichere Umbenennung und persistentes Rückgängigmachen.
- **Hintergrund-Auto-Organisation & Tray** — opt-in Ordnerüberwachung mit `auto`- oder `notify`-Modus, Filterung temporärer Downloads, Stabilitätsprüfung, Menüleisten-/Tray-Steuerung, Desktop-Benachrichtigungen und separater Einzel-Rückgängig-Historie.
- **Responsives Desktop-Layout** — skaliert nahtlos vom kompakten `400 px`-Fenster bis zum zweispaltigen Widescreen-Arbeitsbereich mit rechts angedocktem Einstellungs-Drawer (`≥ 780 px`).
- **Acht Sprachen & Designs** — Englisch, Chinesisch (vereinfacht & traditionell), Japanisch, Koreanisch, Deutsch, Französisch und Spanisch sowie System-/Hell-/Dunkelmodus und dauerhafte Whitelist.

## Sicherheitsmodell

Sift arbeitet mit echten Benutzerdateien. Sicherheit ist daher fest in der Architektur verankert und nicht nur ein abschließender Dialog.

1. **Scans sind strikt schreibgeschützt.** Ordner-Scans, Smart-Checkup und Cache-Scans verändern niemals Dateien.
2. **Automatische Auswahl bleibt konservativ.** Nur als `safe` eingestufte Kandidaten werden automatisch ausgewählt; `review`-Einträge erfordern stets eine bewusste Entscheidung.
3. **Geschützte Pfade werden zentral gefiltert.** Systemverzeichnisse, Zugangsdaten-Ordner, das Benutzer-Home-Verzeichnis und Whitelist-Pfade sind von Empfehlungen und Änderungen ausgeschlossen.
4. **Bereinigung nutzt ausschließlich den Papierkorb.** Im Produktivbetrieb wird `mygo.Shell.TrashItem` aufgerufen – niemals permanente Lösch-APIs.
5. **Doppelte Schutzprüfung.** Bereinigung, manuelle Organisation und Hintergrund-Auto-Organisation prüfen geschützte Pfade sowohl bei der Vorschau als auch unmittelbar vor jeder Änderung.
6. **Organisation ist umkehrbar.** Manuelle Stapel und automatische Verschiebungen verhindern Überschreiben und speichern getrennte Rückgängig-Historien.
7. **Symlinks werden nicht verfolgt.** Scans und Organisation folgen keinen symbolischen Links.

Die gesamte Analyse erfolgt lokal ohne Cloud-Dienst oder Benutzerkonto.

## Funktionsweise

### 1. Auswählen und scannen

Starten Sie über eine Laufwerkskarte, den **Smart-Checkup**, per Drag-and-drop oder über das Kopfzeilen-Menü. Sift meldet den Fortschritt laufend und sammelt Metadaten, Ordnergrößen, Klassifizierungen und Duplikatnachweise.

### 2. Prüfen und bereinigen

Filtern Sie Empfehlungen, prüfen Sie große Dateien und Duplikatgruppen (unter macOS mit `Leertaste` per Quick Look) und passen Sie die Auswahl an. Der Prüf-Drawer zeigt die vom Backend validierte Vorschau inklusive blockierter Pfade an.

### 3. Organisieren, überwachen und rückgängig machen

Wechseln Sie zu **Organisieren**, wählen Sie `by_type`, `by_date` oder `hybrid` und prüfen Sie die Zielstruktur vor dem Anwenden. Für Ordner wie Downloads können Sie unter **Einstellungen → Hintergrund-Auto-Organisation** Regeln festlegen, die neu eintreffende Dateien nach Abschluss des Schreibvorgangs automatisch einsortieren.

## Voraussetzungen (Build aus dem Quellcode)

- **Betriebssystem:** macOS, Windows oder Linux
- In [`go.mod`](../go.mod) festgelegte [Go](https://go.dev/)-Version
- [Bun](https://bun.sh/)
- Plattformspezifische [MyGo](https://github.com/egoist/mygo)-Abhängigkeiten (macOS: Xcode Command Line Tools; Windows: WebView2-Laufzeit; Linux: GTK 3 + WebKitGTK-Entwicklungsheader; optional NSIS `makensis` für Windows-Installer außerhalb von Windows)

## Entwicklung

Abhängigkeiten installieren:

```bash
bun install
go mod download
```

Native App mit Vite Hot Reload starten:

```bash
bun run dev
```

Der Frontend-Dev-Server läuft unter `http://localhost:5173`. Nur das Frontend starten:

```bash
bun run dev:web
```

Ohne MyGo-Shell stehen native Methoden und Events nicht zur Verfügung.

### Wichtige Befehle

| Aufgabe | Befehl |
|---|---|
| Native App mit Vite HMR | `bun run dev` |
| Nur Frontend-Dev-Server | `bun run dev:web` |
| TypeScript-Typprüfung | `bun run typecheck` |
| Frontend-Produktionsbuild | `bun run build:web` |
| Go→TypeScript-Bindings neu erzeugen | `GOFLAGS=-buildvcs=false bun run generate` |
| Backend-Tests | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Go-Kompilierungsprüfung | `go build -buildvcs=false ./...` |
| Für aktuelle Plattform bauen | `bun run build` |
| macOS Universal `.dmg` bauen | `bun run build:mac` |
| Windows `amd64`-Pakete bauen | `bun run build:win` |
| Linux `amd64`-Pakete bauen | `bun run build:linux` |

`mygo build` schreibt Ausgabepakete in das Verzeichnis `build/`.

## CI/CD & Releases

- **Continuous Integration ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml))**: Läuft bei Pushes und Pull Requests auf `main`. Der Job `verify` prüft Frontend-Build, Go-Tests, Aktualität von `src/mygo.ts` sowie Go-Cross-Compiling für `darwin`, `windows` und `linux` (`amd64` & `arm64`). Anschließend erstellt die `build`-Matrix native Pakete auf `macos-latest` (`darwin/universal`), `windows-latest` (`windows/amd64,windows/arm64`) und `ubuntu-latest` (`linux/amd64,linux/arm64`) und lädt sie als Artifacts hoch.
- **Automatisierte Releases ([`.github/workflows/release.yml`](../.github/workflows/release.yml))**: Wird durch das Pushen eines Versions-Tags (`v*`, z. B. `git tag v0.2.0 && git push origin v0.2.0`) oder manuell per `workflow_dispatch` ausgelöst. Erzeugt versionierte macOS-`.dmg`-, Windows-NSIS-`.exe`- + portable `.zip`- sowie Linux-`.deb`/`.rpm`/`.tar.gz`-Pakete samt `SHA256SUMS.txt` und veröffentlicht sie als GitHub Release.

## Architektur

```text
main.go / tray.go / thumb.go  MyGo-Lebenszyklus, Native Bridge, Tray/Benachrichtigungen, Thumbnails
window_windows.go / _other.go Plattformspezifische Fenster-/Titelleisten-Konfiguration
internal/model                Gemeinsame Go-Request-/Response-/Event-Verträge
internal/config               Persistente Einstellungen und Schutzpfad-Abgleich
internal/scanner              Paralleler Read-Only-Scan, Caches, Smart-Checkup, Volumes, Hashing
internal/analyzer             Bereinigungsbewertung, Berichte, Smart-Checkup-Orchestrierung
internal/cleaner              Vorschauprüfung und injizierter Papierkorb-Adapter
internal/organizer            Dry-Run-Pläne, Ausführung, Konfliktumbenennung, Undo-Historie
internal/watcher              Entkoppelte Ordnerüberwachung und Stabilitätsprüfung
src/App.tsx                   Zentrale Workflow- und Zustandssteuerung
src/hooks                     Hooks für Scan, Bereinigung, Organisation, Überwachung und Toasts
src/components                Onboarding, Workspace, Listen, Footer und Einstellungen
src/i18n                      Strikter Nachrichtenvertrag und acht vollständige Übersetzungen
src/index.css                 Hell-/Dunkel-Tokens, responsives Layout und gemeinsame Steuerelemente
src/mygo.ts                   Generierte native Bindings (nicht manuell bearbeiten)
```

### Generierte Bindings

Bearbeiten Sie `src/mygo.ts` niemals manuell. Erzeugen Sie die Datei nach Änderungen an exportierten `Sift`-Methoden, Events oder `internal/model/types.go` neu:

```bash
GOFLAGS=-buildvcs=false bun run generate
```

Übernehmen Sie die aktualisierten Bindings zusammen mit der Go-Änderung und führen Sie Backend- sowie Frontend-Prüfungen aus.

## Konfiguration und lokale Daten

Sift speichert Konfiguration und Undo-Daten im MyGo-Benutzerdatenverzeichnis (unter macOS als Fallback `~/Library/Application Support/Sift`):

- `config.json` — Sprache, Design, Whitelist, Schwellenwerte und Überwachungsregeln.
- `organize_history.json` — bis zu 20 manuelle Organisationsstapel zum Rückgängigmachen.
- `auto_organize_history.json` — bis zu 100 automatische Hintergrund-Verschiebungen zum einzelnen Rückgängigmachen.

`dist/`, `build/` und `.mygo/` enthalten generierte Build-Ausgaben und sind kein Quellcode.

## Überprüfung

Führen Sie nach schichtübergreifenden Änderungen folgende Prüfungen aus:

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

Bei Änderungen an der nativen Schnittstelle zuerst die Bindings neu generieren. UI-Änderungen sollten zudem im nativen Fenster bei `400 px` Mindestbreite, an den Widescreen-Breakpoints (`780 px` / `900 px`), im hellen/dunklen Design sowie per Tastatur geprüft werden.

## Mitwirken

Lesen Sie vor Änderungen [`AGENTS.md`](../AGENTS.md). Dort sind Sicherheitsinvarianten, Regeln für generierten Code, Lokalisierungsvorgaben, Design-Constraints und die Prüfmatrix beschrieben.
