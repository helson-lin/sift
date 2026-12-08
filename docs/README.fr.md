<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Icône de l'application Sift">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  Un utilitaire macOS natif et compact pour analyser, nettoyer et classer vos dossiers sans jamais supprimer définitivement vos fichiers.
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

Sift associe un moteur de système de fichiers en Go et une interface React dans une fenêtre native [MyGo](https://github.com/egoist/mygo). L'analyse s'effectue entièrement en local, explique ce qui occupe l'espace disque, propose des candidats au nettoyage de manière prudente et prévisualise chaque opération de modification avant son exécution.

## Fonctionnalités

- **Vue d'ensemble du dossier** — nombre de fichiers et de dossiers, taille totale, répartition par type, taille des enfants directs et carte d'inactivité.
- **Recommandations de nettoyage prudentes** — les installateurs, fichiers anciens, captures d'écran, fichiers temporaires, dossiers vides et artefacts de build sont évalués en `safe` (Sûr) ou `review` (À voir).
- **Détection des doublons** — regroupement par taille, hachage par échantillonnage et vérification SHA-256 complète pour identifier les fichiers identiques tout en limitant les lectures disque.
- **Découverte des gros fichiers** — met en évidence les fichiers non protégés les plus volumineux du dossier sélectionné.
- **Caches macOS** — inspecte une liste maîtrisée de caches utilisateur, journaux et caches de build/paquets développeur tout en excluant les emplacements critiques d'Apple.
- **Corbeille uniquement** — les éléments sélectionnés sont prévisualisés puis déplacés via l'API Corbeille de macOS, jamais supprimés définitivement.
- **Classement de dossiers** — prévisualise un classement par type (`by_type`), par date (`by_date`) ou hybride (`hybrid`) ; prend en charge les exclusions fichier par fichier, le renommage sans conflit et l'annulation.
- **Intégration native** — glisser-déposer, sélecteur de dossier natif, affichage dans le Finder, Aperçu (Quick Look), progression en direct et annulation.
- **Personnalisation** — thèmes système/clair/sombre, seuils d'analyse configurables, gestion des fichiers cachés et liste blanche persistante.
- **Huit langues** — anglais, chinois simplifié, chinois traditionnel, japonais, coréen, allemand, français et espagnol, avec détection automatique de la langue système.

## Modèle de sécurité

Sift manipule de vrais fichiers utilisateur : la sécurité est donc intégrée à l'architecture plutôt qu'ajoutée sous forme d'une simple boîte de confirmation finale.

1. **L'analyse est strictement en lecture seule.** Les analyses de dossiers et le scan des caches intégré ne modifient jamais le système de fichiers.
2. **La sélection automatique reste prudente.** Seuls les candidats classés `safe` sont sélectionnés automatiquement ; les éléments `review` exigent toujours un choix explicite.
3. **Les chemins protégés sont filtrés de manière centralisée.** Les emplacements système, répertoires d'identifiants, la racine du dossier utilisateur et la liste blanche sont exclus des recommandations comme des modifications.
4. **Le nettoyage passe uniquement par la Corbeille.** En production, le nettoyage appelle `mygo.Shell.TrashItem` et n'utilise aucune API de suppression définitive.
5. **Double vérification de protection.** Le nettoyage et le classement valident chaque chemin lors de la prévisualisation, puis une seconde fois juste avant la modification.
6. **Le classement est réversible.** Sift génère un plan à blanc, évite tout écrasement, enregistre chaque déplacement réussi et conserve l'historique d'annulation récent.
7. **Les liens symboliques ne sont pas suivis.** Les analyses et le classement évitent la traversée de dossiers liés et les sorties de périmètre associées.

Toute l'analyse est réalisée localement par l'application. Ce dépôt ne contient aucun service d'analyse distant ni système de compte.

## Fonctionnement

### 1. Sélectionner et analyser

Déposez un dossier dans la fenêtre, choisissez-en un avec le sélecteur natif, utilisez un raccourci comme Téléchargements ou Bureau, ou lancez le scan des caches macOS. Sift diffuse la progression en temps réel tout en collectant les métadonnées, tailles de dossiers, classifications et preuves de doublons.

### 2. Vérifier et nettoyer

Filtrez les recommandations, examinez les gros fichiers et groupes de doublons, utilisez Aperçu (barre d'espace) au besoin, puis choisissez les chemins à traiter. Le tiroir de vérification affiche l'aperçu validé par le backend, y compris les éléments bloqués, avant tout déplacement vers la Corbeille.

### 3. Classer et annuler

Passez en mode Classer, choisissez `by_type`, `by_date` ou `hybrid`, puis examinez l'arborescence cible proposée. Décochez les fichiers qui doivent rester en place, appliquez le plan et utilisez l'action d'annulation persistante si le résultat ne convient pas.

## Prérequis

- macOS
- Version de [Go](https://go.dev/) déclarée dans [`go.mod`](../go.mod)
- [Bun](https://bun.sh/)
- Les prérequis natifs de développement macOS exigés par MyGo

Sift est conçu spécifiquement pour macOS. Le dépôt inclut des scripts iOS et Android générés par MyGo, mais le Finder, Aperçu, la Corbeille, la détection des caches et les règles de chemins sont propres à macOS ; ces plateformes mobiles ne sont pas des cibles prises en charge.

## Développement

Installer les dépendances :

```bash
bun install
go mod download
```

Démarrer l'application native avec rechargement à chaud Vite :

```bash
bun run dev
```

Le serveur de développement frontend écoute sur `http://localhost:5173`. Pour lancer uniquement ce serveur :

```bash
bun run dev:web
```

Les méthodes et événements natifs ne sont pas disponibles lorsque le frontend s'exécute sans l'enveloppe MyGo.

### Commandes courantes

| Tâche | Commande |
|---|---|
| Application native avec Vite HMR | `bun run dev` |
| Frontend autonome | `bun run dev:web` |
| Vérification de types TypeScript | `bun run typecheck` |
| Build frontend de production | `bun run build:web` |
| Régénérer les bindings Go→TypeScript | `GOFLAGS=-buildvcs=false bun run generate` |
| Tests backend | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Vérification de compilation Go | `go build -buildvcs=false ./...` |
| Build de l'application native | `bun run build` |

`bun run build` exécute `mygo build` et écrit la sortie dans `build/`. Les détails d'empaquetage dépendent de la CLI MyGo installée et de la plateforme cible.

## Architecture

```text
main.go / thumb.go          Cycle de vie MyGo, pont natif, événements, dialogues, API de miniatures
internal/model              Contrats Go partagés (requêtes/réponses/événements)
internal/config             Paramètres persistants et filtre de chemins protégés
internal/scanner            Scan concurrent en lecture seule, caches, hachage, classification
internal/analyzer           Évaluation de nettoyage et construction des rapports
internal/cleaner            Validation d'aperçu et adaptateur Corbeille macOS injecté
internal/organizer          Plans à blanc, application, gestion des conflits, annulation persistante
src/App.tsx                 Orchestration des flux et de l'état frontend
src/components              Vues d'analyse, nettoyage, classement, pied de page et réglages
src/i18n                    Contrat de messages strict et huit traductions complètes
src/index.css               Jetons clair/sombre et primitives d'interface partagées
src/mygo.ts                 Bindings natifs générés automatiquement
```

Le flux principal d'analyse est :

```text
React UI → binding MyGo généré → service Sift → scanner → analyzer → ScanReport
```

Le nettoyage et le classement utilisent des interfaces distinctes de prévisualisation et d'exécution afin de revalider l'état actuel du système de fichiers et des protections avant toute écriture.

### Bindings générés

Ne modifiez jamais `src/mygo.ts` manuellement. Régénérez-le dès qu'une méthode exportée de `Sift`, une déclaration/type d'événement ou un modèle partagé de `internal/model/types.go` change :

```bash
GOFLAGS=-buildvcs=false bun run generate
```

Commitez la mise à jour générée avec les modifications Go, puis exécutez les vérifications backend et frontend.

## Configuration et données locales

Sift stocke ses données dans le répertoire utilisateur MyGo, avec pour chemin de repli :

```text
~/Library/Application Support/Sift
```

Ce répertoire contient :

- `config.json` — langue, thème, liste blanche et règles d'analyse.
- `organize_history.json` — derniers lots de classement réussis utilisés pour l'annulation.

Les sorties de build générées se trouvent dans `dist/`, `build/` et `.mygo/` ; ces répertoires ne sont pas des sources.

## Vérification

Pour un changement couvrant plusieurs couches :

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

Exécutez d'abord la génération des bindings si l'interface native a changé. Les modifications d'interface doivent également être testées dans la fenêtre native réelle à sa largeur minimale de 400 px, en thèmes clair et sombre, et avec navigation au clavier lorsque pertinent.

Le dépôt ne dispose pas actuellement d'un exécuteur de tests frontend. L'automatisation backend comprend un test d'intégration couvrant l'analyse standard, la protection, les doublons, une Corbeille simulée, le classement et l'annulation ; le câblage natif de la fenêtre, les cibles de cache, les événements, l'annulation en cours, les miniatures et le rendu visuel demandent une vérification ciblée.

## Contribuer

Lisez [`AGENTS.md`](../AGENTS.md) avant toute modification. Il définit les invariants de sécurité du dépôt, les règles sur le code généré, les exigences de localisation, les contraintes de thème et la matrice de vérification par type de changement.
