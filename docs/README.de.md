<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Sift App-Symbol">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  Ein kompaktes, natives macOS-Dienstprogramm zum Analysieren, Bereinigen und Ordnen von Ordnern — ohne Benutzerdateien dauerhaft zu löschen.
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

Sift kombiniert eine Go-Dateisystem-Engine mit einer React-Oberfläche in einem nativen [MyGo](https://github.com/egoist/mygo)-Fenster. Alle Scans laufen lokal ab, erklären verständlich, was Speicherplatz belegt, schlagen konservative Bereinigungskandidaten vor und zeigen vor jeder ändernden Aktion eine vollständige Vorschau.

## Funktionen

- **Ordnerübersicht** — Datei- und Ordneranzahl, Gesamtgröße, Typenverteilung, Größenaufteilung direkter Unterelemente sowie eine Inaktivitäts-Heatmap.
- **Konservative Bereinigungsvorschläge** — Installationsdateien, veraltete Dateien, Bildschirmfotos, temporäre Dateien, leere Ordner und Build-Artefakte werden als `safe` (Sicher) oder `review` (Prüfen) bewertet.
- **Duplikaterkennung** — Größengruppierung, Stichproben-Hashing und vollständige SHA-256-Prüfung finden identische Dateien bei minimalen Lesevorgängen.
- **Große Dateien finden** — Listet die größten ungeschützten Dateien im gewählten Ordner auf.
- **macOS-Caches** — Prüft kuratierte Benutzer-Caches, Protokolle sowie Entwickler-Build-/Paket-Caches und schließt kritische Apple-Systempfade konsequent aus.
- **Nur in den Papierkorb** — Ausgewählte Einträge werden zuerst geprüft und anschließend über die macOS-Papierkorb-API verschoben — niemals dauerhaft gelöscht.
- **Ordner ordnen** — Erstellt eine Vorschau zum Sortieren nach Typ (`by_type`), Datum (`by_date`) oder kombiniert (`hybrid`); unterstützt Einzeldatei-Ausschlüsse, kollisionssicheres Umbenennen und Rückgängigmachen.
- **Nativer Komfort** — Drag & Drop, native Ordnerauswahl, Im Finder zeigen, Übersicht (Quick Look), Live-Fortschritt und Abbrechen.
- **Personalisierung** — System-/Hell-/Dunkel-Design, anpassbare Schwellenwerte, Steuerung versteckter Dateien und eine dauerhafte Schutzliste (Whitelist).
- **Acht Sprachen** — Englisch, Chinesisch (vereinfacht), Chinesisch (traditionell), Japanisch, Koreanisch, Deutsch, Französisch und Spanisch inkl. automatischer Systemspracherkennung.

## Sicherheitsmodell

Da Sift mit echten Benutzerdateien arbeitet, ist Sicherheit Teil der Architektur und kein nachträglich hinzugefügter Bestätigungsdialog.

1. **Scans sind strikt schreibgeschützt.** Ordner-Scans und der integrierte Cache-Scan verändern niemals Dateisysteminhalte.
2. **Automatische Auswahl bleibt konservativ.** Nur als `safe` eingestufte Kandidaten werden automatisch ausgewählt; `review`-Einträge erfordern stets eine ausdrückliche Auswahl.
3. **Geschützte Pfade werden zentral gefiltert.** Systembereiche, Verzeichnisse mit Zugangsdaten, das Benutzer-Home-Stammverzeichnis sowie geschützte Whitelist-Pfade sind von Vorschlägen und Änderungen ausgeschlossen.
4. **Bereinigung nutzt ausschließlich den Papierkorb.** Im Produktivbetrieb wird `mygo.Shell.TrashItem` aufgerufen; es gibt keine dauerhaften Lösch-APIs.
5. **Doppelte Schutzprüfung.** Bereinigung und Ordnen validieren Pfade sowohl bei der Vorschau als auch unmittelbar vor jeder Ausführung erneut.
6. **Ordnen ist umkehrbar.** Sift erstellt vorab einen Probelaufplan, verhindert Überschreibungen, protokolliert erfolgreiche Verschiebungen und speichert den jüngsten Rückgängig-Verlauf.
7. **Symlinks werden nicht verfolgt.** Scans und Sortiervorgänge vermeiden das Durchlaufen symbolischer Links und zugehörige Pfadausbrüche.

Die gesamte Analyse erfolgt lokal in der Anwendung. Dieses Repository enthält weder einen Remote-Analysedienst noch ein Kontosystem.

## So funktioniert es

### 1. Auswählen und scannen

Ziehen Sie einen Ordner in das Fenster, wählen Sie einen über den nativen Dialog, nutzen Sie Schnellzugriffe wie Downloads oder Schreibtisch oder starten Sie den kuratierten macOS-Cache-Scan. Sift meldet den Fortschritt laufend und sammelt Metadaten, Ordnergrößen, Klassifizierungen sowie Duplikatnachweise.

### 2. Prüfen und bereinigen

Filtern Sie Vorschläge, untersuchen Sie große Dateien und Duplikatgruppen, nutzen Sie bei Bedarf die Übersicht (Leertaste) und wählen Sie gezielt Pfade aus. Die Prüfansicht zeigt die vom Backend validierte Vorschau inklusive blockierter Einträge, bevor etwas in den Papierkorb verschoben wird.

### 3. Ordnen und rückgängig machen

Wechseln Sie zu „Ordnen“, wählen Sie `by_type`, `by_date` oder `hybrid` und prüfen Sie den erzeugten Zielbaum. Deaktivieren Sie Dateien, die an Ort und Stelle bleiben sollen, wenden Sie den Plan an und machen Sie die Aktion bei Bedarf über den gespeicherten Verlauf rückgängig.

## Voraussetzungen

- macOS
- Die in [`go.mod`](../go.mod) angegebene [Go](https://go.dev/)-Version
- [Bun](https://bun.sh/)
- Die von MyGo benötigten nativen macOS-Entwicklungswerkzeuge

Sift ist bewusst auf macOS ausgerichtet. Das Repository enthält von MyGo erzeugte iOS- und Android-Skripte, aber Finder, Übersicht, Papierkorb, Cache-Erkennung und Pfadregeln sind macOS-spezifisch; mobile Plattformen sind keine unterstützten Ziele.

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

Der Frontend-Entwicklungsserver läuft unter `http://localhost:5173`. Nur diesen Server starten:

```bash
bun run dev:web
```

Ohne die MyGo-Shell stehen native Methoden und Ereignisse im Frontend nicht zur Verfügung.

### Häufige Befehle

| Aufgabe | Befehl |
|---|---|
| Native App mit Vite HMR | `bun run dev` |
| Eigenständiges Frontend | `bun run dev:web` |
| TypeScript-Typprüfung | `bun run typecheck` |
| Frontend-Produktionsbuild | `bun run build:web` |
| Go→TypeScript-Bindings neu erzeugen | `GOFLAGS=-buildvcs=false bun run generate` |
| Backend-Tests | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Go-Kompilierprüfung | `go build -buildvcs=false ./...` |
| Native App bauen | `bun run build` |

`bun run build` ruft `mygo build` auf und schreibt die Ausgabe nach `build/`. Details zur Paketierung hängen von der installierten MyGo-CLI und der Zielplattform ab.

## Architektur

```text
main.go / thumb.go          MyGo-Lebenszyklus, native Brücke, Events, Dialoge, Thumbnail-API
internal/model              Gemeinsame Go-Request-/Response-/Event-Verträge
internal/config             Persistente Einstellungen und Schutzpfad-Matcher
internal/scanner            Nebenläufiger schreibgeschützter Scan, Cache-Scan, Hashing, Klassifizierung
internal/analyzer           Bereinigungsbewertung und Berichterstellung
internal/cleaner            Vorschau-Validierung und injizierter macOS-Papierkorb-Adapter
internal/organizer          Probelaufpläne, Ausführung, Kollisionsbehandlung, persistentes Rückgängig
src/App.tsx                 Frontend-Workflow und Zustandssteuerung
src/components              Scan-, Bereinigungs-, Ordnungs-, Footer- und Einstellungsansichten
src/i18n                    Strikter Nachrichtenvertrag und acht vollständige Übersetzungen
src/index.css               Hell-/Dunkel-Tokens und gemeinsame Steuerelemente
src/mygo.ts                 Automatisch erzeugte native Bindings
```

Der Haupt-Scan-Datenfluss:

```text
React UI → generiertes MyGo-Binding → Sift-Service → scanner → analyzer → ScanReport
```

Bereinigung und Ordnen trennen Vorschau/Plan und Ausführung, sodass vor jeder Mutation der aktuelle Dateisystem- und Schutzstatus erneut geprüft wird.

### Generierte Bindings

Bearbeiten Sie `src/mygo.ts` niemals manuell. Erzeugen Sie die Datei immer dann neu, wenn sich eine exportierte gebundene `Sift`-Methode, eine Event-Deklaration/-Typisierung oder ein gemeinsames Modell in `internal/model/types.go` ändert:

```bash
GOFLAGS=-buildvcs=false bun run generate
```

Committen Sie das aktualisierte Binding zusammen mit den Go-Änderungen und führen Sie anschließend sowohl Backend- als auch Frontend-Prüfungen aus.

## Konfiguration und lokale Daten

Sift speichert Daten im MyGo-Benutzerdatenverzeichnis mit folgendem Fallback-Pfad:

```text
~/Library/Application Support/Sift
```

Darin befinden sich:

- `config.json` — Sprache, Erscheinungsbild, Whitelist und Analyseregeln.
- `organize_history.json` — Kürzlich erfolgreich ausgeführte Ordnungsstapel zum Rückgängigmachen.

Generierte Build-Artefakte liegen unter `dist/`, `build/` und `.mygo/` und sind kein Quellcode.

## Überprüfung

Für schichtübergreifende Änderungen:

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

Führen Sie bei Änderungen an der nativen Schnittstelle zuerst die Binding-Generierung aus. UI-Änderungen sollten zudem im tatsächlichen nativen Fenster bei der Mindestbreite von 400 px, im hellen und dunklen Design sowie per Tastatur geprüft werden.

Derzeit gibt es keinen Frontend-Testrunner. Die Backend-Automatisierung besteht aus einem Integrationstest für normalen Scan/Analyse, Schutzregeln, Duplikate, gemockten Papierkorb, Ordnen und Rückgängig; native Fensteranbindung, Cache-Ziele, Events, Abbruch, Thumbnails und Darstellung erfordern gezielte Prüfungen.

## Mitwirken

Lesen Sie vor Änderungen bitte [`AGENTS.md`](../AGENTS.md). Dort sind Sicherheitsinvarianten, Regeln für generierten Code, Lokalisierungsanforderungen, Theme-Vorgaben und die änderungsspezifische Prüfmatrix festgelegt.
