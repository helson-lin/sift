import { baseName, type Messages } from "../types";

export const fr: Messages = {
  clean: "Nettoyer",
  organize: "Classer",
  selectAll: "Tout choix",
  clearSel: "Effacer",
  wheelTitle: "Carte d’inactivité",
  wheelHint: "Cliquer ou glisser le seuil",
  all: "Tout",
  safe: "Sûr",
  review: "À voir",
  dupes: "Doubl.",
  largeFiles: "Gros",
  selectSafe: (n) => `Sûrs (${n})`,
  searchPlaceholder: "Filtrer par nom ou .ext…",
  searchToggle: "Rechercher",
  sortSize: "Taille",
  sortOldest: "Inactifs",
  sortToggle: "Changer le tri",
  systemCaches: "Caches macOS",
  systemCachesSub: "Apps · Xcode · npm / Homebrew",
  largeFileShare: (pct) => `${pct} du dossier`,
  clearGoLarge: "Voir les gros fichiers",
  selectedSub: (n, total) => `${n} sélect. · ${total} au total`,
  orgSub: (g) => `${g} dossiers · annulable`,
  wheelDays: (d) => (d === 0 ? "Tout" : d >= 365 ? "≥ 1a" : `≥ ${d}j`),
  wheelSummary: (n, sz) => `${n} · ${sz}`,
  wheelHoverDate: (dt, ago, n, sz) =>
    n > 0 ? `${dt} (${ago}j) · ${n} · ${sz}` : `${dt} (${ago}j) · 0`,
  wheelHoverOlder: (minD, maxD, n, sz) =>
    n > 0
      ? `${minD === maxD ? `${minD}j` : `${minD}–${maxD}j`} · ${n} · ${sz}`
      : `1a+ · 0`,
  wheelPreset: (d) => (d === 0 ? "Tout" : d >= 365 ? "1a+" : `${d}j`),
  heat1y: "1a",
  heat6m: "6m",
  heatLess: "Moins",
  heatMore: "Plus",
  daysIdle: (d) => (d <= 0 ? "Aujourd’hui" : `${d} j inactif`),
  created: "Créé",
  modified: "Modifié",
  accessed: "Ouvert",
  daysAgo: (d) => (d <= 0 ? "Aujourd’hui" : d === 1 ? "Hier" : `il y a ${d}j`),
  quickLook: "Aperçu",
  quickLookShortcut: "Espace",
  finder: "Finder",
  protect: "Protéger",
  toggleDetails: "Afficher les détails",
  remove: "Retirer",
  reviewBtn: (n) => `Vérifier (${n})`,
  closeList: "Masquer",
  moveTrash: "Corbeille",
  confirmTrash: (n) => `Confirmer (${n})`,
  movingProg: (done, tot) => `Vers la Corbeille ${done} / ${tot}…`,
  orgProg: (done, tot) => `Classement ${done} / ${tot}…`,
  cancel: "Annuler",
  tCanceled: "Opération annulée",
  drawerTitle: "Corbeille macOS uniquement · Restauration possible",
  blockedTag: "Protégé",
  orgStrategyTitle: "Stratégie · Aperçu",
  orgStat: (files, folders) => `${files} fichiers → ${folders} dossiers`,
  byType: "Par type",
  byDate: "Par date",
  hybrid: "Hybride",
  orgHint: "Cliquez un dossier pour prévisualiser",
  undoLast: "Annuler",
  orgFooterNote: "Ignore protégés et paquets .app",
  applyOrg: "Classer",
  filesCount: (n) => `${n} fichiers`,
  moreFiles: (n) => `+ ${n} autres fichiers`,
  showLess: "Réduire",
  orgSelectedNote: (a, b) => (a === b ? `${b} fichiers` : `${a} sur ${b}`),
  orgEmptyTitle: "Déjà bien rangé",
  orgEmptySub: (skipped) => `Aucun fichier isolé à déplacer (${skipped} ignorés).`,
  pickFolder: "Choisir un dossier…",
  rescan: "Réanalyser",
  quickFolders: {
    downloads: "Téléchargements",
    desktop: "Bureau",
    documents: "Documents",
    pictures: "Images",
  },
  scanningStatus: (files, bytes) => `${files} fichiers analysés · ${bytes}`,
  hashingStatus: "Vérification des doublons…",
  dialogPickTitle: "Choisir un dossier à analyser",
  dialogPickMessage: "Sift analyse en lecture seule et ne supprime jamais définitivement vos fichiers.",
  dialogPickBtn: "Analyser",
  dialogWhitelistTitle: "Protéger un dossier dans la liste blanche",
  dialogWhitelistBtn: "Protéger",
  obTitle: "Déposez un dossier à analyser",
  obSub: "Analyse tailles, dates d’accès, doublons et classe les fichiers épars en un clic.",
  obPick: "Choisir un dossier…",
  obQuickTitle: "Accès rapide",
  obSafeFoot: "Lecture seule · Déplace uniquement vers la Corbeille macOS",
  clearTitle: "Tout est propre",
  clearSub: (d) =>
    d > 0
      ? `Aucun fichier dormant de plus de ${d} jours trouvé.`
      : "Ce dossier semble propre, aucun résidu détecté.",
  clearResetWheel: "Tout afficher (0j)",
  clearGoOrg: "Essayer Classer",
  back: "Retour",
  settingsTitle: "Réglages",
  reset: "Réinitialiser",
  done: "Terminé",
  settingsSavedNote: "Enregistré localement · effet immédiat",
  secGeneral: "Général & Sécurité",
  langLabel: "Langue",
  langSystem: (name) => `Système (${name})`,
  appearLabel: "Apparence",
  auto: "Auto",
  light: "Clair",
  dark: "Sombre",
  delPolicy: ["Politique de suppression", "Ne supprime jamais définitivement ; utilise la Corbeille"],
  trashOnly: "Corbeille seule",
  secRules: "Règles d’analyse",
  secInstant: "Instantané",
  rInstaller: ["Anciens installeurs", "Jours d’inactivité .dmg / .pkg / .xip"],
  rBuild: ["Caches de build", "node_modules / target / .next"],
  rShot: ["Anciennes captures", "Captures d’écran et vidéos (jours)"],
  rStale: ["Gros fichiers inactifs", "Jours sans modification ni ouverture"],
  rLarge: ["Seuil gros fichier", "Signaler les fichiers au-dessus de"],
  rDup: ["Taille min. doublon", "Ignorer les très petits fichiers"],
  rHidden: ["Fichiers cachés", ".DS_Store et ._* toujours détectés"],
  unitDays: "j",
  secWhitelist: (n) => `Liste blanche (${n})`,
  addFolder: "Ajouter",
  wlEmpty: "Aucun chemin protégé. Survolez une ligne et cliquez l’icône bouclier.",
  wlBuiltin: "Protections intégrées : /System · ~/.ssh · Keychains",
  wlEnabled: "Actif",
  categories: {
    installer: "Ancien installeur",
    build_cache: "Cache de build",
    app_cache: "Cache d’app",
    dev_cache: "Cache dev",
    app_log: "Journaux",
    temp_log: "Résidu macOS",
    stale_large: "Gros fichier",
    old_screenshot: "Ancienne capture",
    duplicate: "Doublon",
    empty_dir: "Dossier vide",
  },
  badgeRebuildable: "Recréable",
  badgeHasCopy: "Original gardé",
  badgeSafe: "Sûr",
  badgeCheck: "Vérifier",
  keptPrefix: "Gardé",
  explainCandidate: (item) => {
    switch (item.category) {
      case "build_cache":
        return item.safety === "safe"
          ? `Dossier de build/dépendances recréable (${item.name}), inactif depuis ${item.ageDaysModified} jours. Peut être mis à la Corbeille sans risque.`
          : `Volumineux cache de build (${item.name}), modifié il y a ${item.ageDaysModified} j. Recréable via votre gestionnaire de paquets.`;
      case "duplicate": {
        const keep = baseName(item.relatedKeepPath);
        return keep
          ? `Copie SHA-256 identique à « ${keep} ». L’original reste intact.`
          : "Copie SHA-256 identique. Peut être supprimée tout en gardant l’original.";
      }
      case "installer":
        return item.safety === "safe"
          ? `Installeur macOS inutilisé depuis ${item.ageDaysModified} jours. Généralement sans risque une fois installé.`
          : `Installeur ou archive récent (${item.ageDaysModified} j). Vérifiez qu’il n’est plus utile.`;
      case "temp_log":
        return item.name === ".DS_Store" || item.name.startsWith("._")
          ? "Fichier de métadonnées macOS Finder / AppleDouble. Suppression sans risque."
          : `Fichier temporaire, téléchargement incomplet ou journal (modifié il y a ${item.ageDaysModified} j).`;
      case "old_screenshot":
        return `Capture d’écran ou vidéo créée il y a ${item.ageDaysCreated} j, ouverte il y a ${item.ageDaysAccessed} j.`;
      case "stale_large":
        return `Gros fichier non modifié depuis ${item.ageDaysModified} j (ouvert il y a ${item.ageDaysAccessed} j). Vérifiez avec Espace avant suppression.`;
      case "app_cache":
        return `Cache d’application utilisateur (${item.name}), mis à jour il y a ${item.ageDaysModified} j. Recréé automatiquement au besoin.`;
      case "dev_cache":
        return item.safety === "safe"
          ? `Cache de build ou de paquets (${item.name}), inactif depuis ${item.ageDaysModified} j. Peut être mis à la Corbeille sans risque.`
          : `Volumineuse archive ou cache de modèles (${item.name}). Vérifiez avant suppression pour éviter un nouveau téléchargement.`;
      case "app_log":
        return `Journaux d’application (${item.name}), mis à jour il y a ${item.ageDaysModified} j. Suppression sans risque.`;
      case "empty_dir":
        return `Dossier vide sans changement depuis ${item.ageDaysModified} jours.`;
      default:
        return `Dernière modification il y a ${item.ageDaysModified} jours.`;
    }
  },
  tScanDone: (files, sz) => `${files} fichiers analysés · ${sz} récupérables`,
  tTrashed: (n, sz) => `${n} éléments (${sz}) déplacés dans la Corbeille`,
  tProtected: (name) => `« ${name} » ajouté à la liste blanche`,
  tSaved: "Réglages enregistrés",
  tReset: "Règles par défaut restaurées",
  tOrgDone: (n) => `${n} fichiers classés en toute sécurité`,
  tUndoDone: (n) => `${n} fichiers restaurés à leur emplacement`,
  tSelectAll: (n) => `${n} éléments sélectionnés`,
  recentFolders: "Récents",
  removeFromBatch: "Retirer de la sélection",
  tTrashedPartial: (trashed, failed, sz) =>
    `${trashed} éléments (${sz}) déplacés · ${failed} échec(s)`,
  trashFailedTitle: (n) => `${n} éléments n’ont pas pu être déplacés`,
  dismiss: "Fermer",
  orgIncludeDirs: "Inclure les dossiers",
  orgToggleGroup: (folder) => `Tout basculer dans ${folder}`,
  undoDetail: (folder, count) => `Dernier : ${folder} (${count} fichiers)`,
  dupGroupMeta: (copies, sz) => `${copies} copies · ${sz} récupérables`,
  dupKeep: "Conserver",
  dupKeepThis: "Conserver celui-ci",
  winMinimize: "Réduire",
  winMaximize: "Agrandir",
  winRestore: "Restaurer",
  winClose: "Fermer",
  winQuickClean: "Nettoyage rapide C:",
  winQuickCleanSub: "Fichiers temp., caches navigateur & dev, installeurs",
  explorer: "Explorateur",
};
