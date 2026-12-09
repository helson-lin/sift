<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Icône de l’application Sift">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  Un utilitaire de bureau natif et compact pour macOS, Windows et Linux permettant d’analyser, nettoyer et organiser vos dossiers sans jamais supprimer définitivement vos fichiers.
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
  <a href="README.de.md">Deutsch</a> ·
  <strong>Français</strong> ·
  <a href="README.es.md">Español</a>
</p>

Sift associe un moteur de système de fichiers en Go à une interface React dans une fenêtre native [MyGo](https://github.com/egoist/mygo). L’analyse est entièrement locale, explique l’occupation de l’espace, propose des nettoyages prudents, permet une organisation automatique en arrière-plan et prévisualise chaque modification avant exécution.

<p align="center">
  <img src="assets/demo.gif" width="420" alt="Démo de Sift">
</p>

## Téléchargement et installation

Les paquets précompilés pour **macOS**, **Windows** et **Linux** sont publiés automatiquement sur [GitHub Releases](https://github.com/helson-lin/sift/releases) :

| Plateforme | Architectures | Paquets |
|---|---|---|
| **macOS** | Universel (`arm64` + `amd64`) | `sift-<version>.dmg` |
| **Windows** | `amd64`, `arm64` | `sift-setup-<version>-<arch>.exe` (installeur NSIS), `sift-<version>-windows-<arch>-portable.zip` |
| **Linux** | `amd64`, `arm64` | `.deb`, `.rpm`, `.tar.gz` (avec `install.sh`) |

> **Note Linux :** Les paquets `.deb` et `.rpm` déclarent automatiquement les dépendances GTK et WebKitGTK. Si vous utilisez l’archive `.tar.gz`, vérifiez que GTK 3 et WebKitGTK (`webkit2gtk-4.1`) sont installés sur votre système.

## Fonctionnalités

- **Accueil centré sur les disques et bilan intelligent** — affiche les disques montés et leur capacité, un bilan intelligent en un clic (caches sélectionnés + dossiers utilisateur fréquents), une analyse complète du dossier personnel (`~`), les raccourcis rapides et l’historique récent.
- **Vue d’ensemble et carte d’inactivité** — nombre de fichiers et dossiers, taille totale, répartition par type, taille des sous-dossiers directs et carte thermique d’inactivité sur 6 mois / 1 an.
- **Recommandations de nettoyage prudentes** — installeurs, fichiers anciens, captures d’écran, fichiers temporaires, dossiers vides et artefacts de build sont classés en `safe` ou `review`.
- **Détection des doublons** — regroupement par taille, hachage par échantillonnage et vérification SHA-256 complète pour identifier les fichiers identiques sans lectures inutiles.
- **Découverte des gros fichiers** — met en avant les plus gros fichiers non protégés de la cible sélectionnée.
- **Nettoyage rapide par plateforme** — analyse ciblée des caches utilisateur/développeur sur macOS (en excluant les chemins système Apple critiques) et nettoyage rapide du lecteur C sur Windows.
- **Corbeille uniquement** — les éléments sélectionnés sont prévisualisés puis déplacés via l’API native de corbeille du système, jamais supprimés définitivement.
- **Organisation de dossiers et annulation** — prévisualisation par type (`by_type`), date (`by_date`) ou stratégie hybride (`hybrid`) ; prise en charge des sous-dossiers, exclusions par fichier, renommage sans écrasement et annulation persistante.
- **Organisation automatique en arrière-plan et barre système** — règles opt-in par dossier (`auto` ou `notify`), filtrage des téléchargements temporaires, vérification de stabilité d’écriture, contrôles dans la barre de menus / zone de notification, notifications de bureau et historique d’annulation dédié par élément.
- **Interface responsive** — s’adapte d’une fenêtre compacte de `400 px` à un espace de travail à deux colonnes avec panneau de réglages ancré à droite en mode large (`≥ 780 px`).
- **Huit langues et thèmes** — anglais, chinois simplifié/traditionnel, japonais, coréen, allemand, français et espagnol, avec thèmes système/clair/sombre et liste blanche persistante.

## Modèle de sécurité

Sift manipule de vrais fichiers utilisateur ; la sécurité est donc intégrée à l’architecture plutôt qu’ajoutée via une simple boîte de confirmation finale.

1. **L’analyse est strictement en lecture seule.** Les analyses de dossiers, le bilan intelligent et les caches ne modifient jamais le système de fichiers.
2. **La sélection automatique est conservatrice.** Seuls les candidats classés `safe` sont présélectionnés ; les éléments `review` exigent toujours un choix explicite.
3. **Filtrage centralisé des chemins protégés.** Les répertoires système, dossiers d’identifiants, la racine du dossier personnel et la liste blanche sont exclus des recommandations et des mutations.
4. **Nettoyage via la corbeille uniquement.** En production, Sift appelle `mygo.Shell.TrashItem` et n’utilise aucune API de suppression définitive.
5. **Double validation des protections.** Le nettoyage, l’organisation manuelle et l’organisation automatique vérifient les protections lors de la prévisualisation puis juste avant chaque modification.
6. **Organisation réversible.** Les lots manuels et déplacements automatiques évitent tout écrasement et conservent des historiques d’annulation distincts.
7. **Aucun suivi des liens symboliques.** L’analyse et l’organisation ignorent les liens symboliques pour éviter boucles et contournements.

Toute l’analyse s’effectue localement, sans service distant ni compte utilisateur.

## Fonctionnement

### 1. Sélectionner et analyser

Démarrez depuis une carte disque, lancez le **Bilan intelligent**, déposez un dossier sur la fenêtre ou choisissez-en un depuis l’en-tête. Sift remonte la progression en direct tout en collectant métadonnées, tailles, catégories et preuves de doublons.

### 2. Vérifier et nettoyer

Filtrez les recommandations, examinez les gros fichiers et groupes de doublons (avec Coup d’œil via `Espace` sur macOS) et ajustez votre sélection. Le tiroir de vérification affiche l’aperçu validé par le backend, y compris les éléments bloqués, avant tout envoi à la corbeille.

### 3. Organiser, surveiller et annuler

Passez à **Organiser**, choisissez `by_type`, `by_date` ou `hybrid` et contrôlez l’arborescence cible avant application. Pour des dossiers comme Téléchargements, ajoutez des règles dans **Réglages → Organisation auto en arrière-plan** afin de classer automatiquement les nouveaux fichiers une fois leur écriture terminée.

## Prérequis (compilation depuis les sources)

- **Système :** macOS, Windows ou Linux
- Version de [Go](https://go.dev/) indiquée dans [`go.mod`](../go.mod)
- [Bun](https://bun.sh/)
- Prérequis natifs de [MyGo](https://github.com/egoist/mygo) (Xcode Command Line Tools sur macOS ; WebView2 sur Windows ; en-têtes GTK 3 et WebKitGTK sur Linux ; NSIS `makensis` optionnel pour générer l’installeur Windows hors Windows)

## Développement

Installer les dépendances :

```bash
bun install
go mod download
```

Lancer l’application native avec rechargement à chaud Vite :

```bash
bun run dev
```

Le serveur frontend tourne sur `http://localhost:5173`. Pour lancer uniquement le frontend :

```bash
bun run dev:web
```

Les méthodes et événements natifs ne sont pas disponibles lorsque le frontend fonctionne sans le shell MyGo.

### Commandes courantes

| Tâche | Commande |
|---|---|
| Application native avec Vite HMR | `bun run dev` |
| Serveur frontend seul | `bun run dev:web` |
| Vérification TypeScript | `bun run typecheck` |
| Build de production frontend | `bun run build:web` |
| Régénérer les bindings Go→TypeScript | `GOFLAGS=-buildvcs=false bun run generate` |
| Tests backend | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Vérification de compilation Go | `go build -buildvcs=false ./...` |
| Compiler pour la plateforme actuelle | `bun run build` |
| Compiler le `.dmg` universel macOS | `bun run build:mac` |
| Compiler les paquets Windows `amd64` | `bun run build:win` |
| Compiler les paquets Linux `amd64` | `bun run build:linux` |

`mygo build` écrit les paquets générés dans `build/`.

## CI/CD et Releases

- **Intégration continue ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml))** : s’exécute lors des pushs et Pull Requests sur `main`. Le job `verify` vérifie le build frontend, les tests Go, la synchronisation de `src/mygo.ts` et la compilation croisée pour `darwin`, `windows` et `linux` (`amd64` et `arm64`). La matrice `build` génère ensuite les paquets natifs sur `macos-latest` (`darwin/universal`), `windows-latest` (`windows/amd64,windows/arm64`) et `ubuntu-latest` (`linux/amd64,linux/arm64`) puis les publie comme artefacts.
- **Releases automatisées ([`.github/workflows/release.yml`](../.github/workflows/release.yml))** : déclenchées par le push d’un tag `v*` (ex. `git tag v0.2.0 && git push origin v0.2.0`) ou manuellement via `workflow_dispatch`. Génère les paquets versionnés macOS `.dmg`, Windows NSIS `.exe` + `.zip` portable, Linux `.deb` / `.rpm` / `.tar.gz`, calcule `SHA256SUMS.txt` et publie la GitHub Release.

## Architecture

```text
main.go / tray.go / thumb.go  Cycle de vie MyGo, pont natif, tray/notifications, miniatures
window_windows.go / _other.go Configuration de fenêtre sans bordure / barre de titre par OS
internal/model                Contrats Go partagés requêtes/réponses/événements
internal/config               Paramètres persistés et filtrage des chemins protégés
internal/scanner              Analyse concurrente en lecture seule, caches, bilan intelligent, volumes, hachage
internal/analyzer             Évaluation de nettoyage, rapports et orchestration du bilan intelligent
internal/cleaner              Validation d’aperçu et adaptateur corbeille OS injecté
internal/organizer            Plans à blanc, exécution, renommage sûr et annulation persistée
internal/watcher              Moteur de surveillance en arrière-plan découplé et sonde de stabilité
src/App.tsx                   Orchestration principale des flux et de l’état
src/hooks                     Hooks de scan, nettoyage, organisation, surveillance et notifications
src/components                Vues accueil, espace de travail, listes, pied de page et réglages
src/i18n                      Contrat strict de messages et huit traductions complètes
src/index.css                 Jetons clair/sombre, mise en page responsive et primitives partagées
src/mygo.ts                   Bindings natifs générés (ne jamais modifier manuellement)
```

### Bindings générés

Ne modifiez jamais `src/mygo.ts` à la main. Régénérez-le dès qu’une méthode exportée de `Sift`, un événement ou un modèle de `internal/model/types.go` change :

```bash
GOFLAGS=-buildvcs=false bun run generate
```

Validez la mise à jour des bindings avec les sources Go puis lancez les vérifications backend et frontend.

## Configuration et données locales

Sift stocke sa configuration et ses historiques dans le répertoire de données utilisateur de MyGo (avec repli sur `~/Library/Application Support/Sift` sous macOS) :

- `config.json` — langue, thème, liste blanche, seuils d’analyse et règles de surveillance.
- `organize_history.json` — derniers lots d’organisation manuelle (jusqu’à 20) pour l’annulation.
- `auto_organize_history.json` — derniers déplacements automatiques (jusqu’à 100) pour l’annulation unitaire.

`dist/`, `build/` et `.mygo/` contiennent des fichiers générés et ne font pas partie des sources.

## Vérification

Après une modification transversale :

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

Régénérez les bindings en premier si l’interface native a changé. Les modifications d’interface doivent aussi être testées dans la fenêtre native à la largeur minimale de `400 px`, aux seuils larges (`780 px` / `900 px`), en thème clair et sombre, ainsi qu’au clavier.

## Contribuer

Consultez [`AGENTS.md`](../AGENTS.md) avant toute modification. Il précise les invariants de sécurité, les règles sur le code généré, les exigences de localisation, les contraintes de thème et la matrice de vérification.
