import { baseName, type Messages } from "../types";

export const es: Messages = {
  clean: "Limpiar",
  organize: "Ordenar",
  selectAll: "Sel. todo",
  clearSel: "Limpiar",
  wheelTitle: "Mapa de inactividad",
  wheelHint: "Clic o arrastra el umbral",
  all: "Todo",
  safe: "Seguro",
  review: "Revisar",
  dupes: "Dupl.",
  largeFiles: "Grandes",
  selectSafe: (n) => `Seguros (${n})`,
  searchPlaceholder: "Filtrar nombre o .ext…",
  searchToggle: "Buscar archivos",
  sortSize: "Tamaño",
  sortOldest: "Inactivos",
  sortToggle: "Cambiar orden",
  systemCaches: "Cachés de macOS",
  systemCachesSub: "Apps · Xcode · npm / Homebrew",
  largeFileShare: (pct) => `${pct} de la carpeta`,
  clearGoLarge: "Ver archivos grandes",
  selectedSub: (n, total) => `${n} selecc. · ${total} total`,
  orgSub: (g) => `${g} carpetas · reversible`,
  wheelDays: (d) => (d === 0 ? "Todo" : d >= 365 ? "≥ 1a" : `≥ ${d}d`),
  wheelSummary: (n, sz) => `${n} · ${sz}`,
  wheelHoverDate: (dt, ago, n, sz) =>
    n > 0 ? `${dt} (${ago}d) · ${n} · ${sz}` : `${dt} (${ago}d) · 0`,
  wheelHoverOlder: (minD, maxD, n, sz) =>
    n > 0
      ? `${minD === maxD ? `${minD}d` : `${minD}–${maxD}d`} · ${n} · ${sz}`
      : `1a+ · 0`,
  wheelPreset: (d) => (d === 0 ? "Todo" : d >= 365 ? "1a+" : `${d}d`),
  heat1y: "1a",
  heat6m: "6m",
  heatLess: "Menos",
  heatMore: "Más",
  daysIdle: (d) => (d <= 0 ? "Hoy" : `${d} d inactivo`),
  created: "Creado",
  modified: "Modificado",
  accessed: "Abierto",
  daysAgo: (d) => (d <= 0 ? "Hoy" : d === 1 ? "Ayer" : `hace ${d}d`),
  quickLook: "Vista rápida",
  quickLookShortcut: "Espacio",
  finder: "Finder",
  protect: "Proteger",
  toggleDetails: "Mostrar u ocultar detalles",
  remove: "Quitar",
  reviewBtn: (n) => `Revisar (${n})`,
  closeList: "Ocultar",
  moveTrash: "A la Papelera",
  confirmTrash: (n) => `Confirmar (${n})`,
  movingProg: (done, tot) => `Moviendo a Papelera ${done} / ${tot}…`,
  orgProg: (done, tot) => `Ordenando ${done} / ${tot}…`,
  cancel: "Cancelar",
  tCanceled: "Operación cancelada",
  drawerTitle: "Solo a la Papelera de macOS · Se puede restaurar",
  blockedTag: "Protegido",
  orgStrategyTitle: "Estrategia · Vista previa",
  orgStat: (files, folders) => `${files} archivos → ${folders} carpetas`,
  byType: "Por tipo",
  byDate: "Por fecha",
  hybrid: "Híbrido",
  orgHint: "Haz clic en una carpeta para previsualizar",
  undoLast: "Deshacer",
  orgFooterNote: "Omite protegidos y paquetes .app",
  applyOrg: "Ordenar",
  filesCount: (n) => `${n} archivos`,
  moreFiles: (n) => `+ ${n} archivos más`,
  showLess: "Ver menos",
  orgSelectedNote: (a, b) => (a === b ? `${b} archivos` : `${a} de ${b}`),
  orgEmptyTitle: "Ya está ordenado",
  orgEmptySub: (skipped) => `No hay archivos sueltos para mover (${skipped} omitidos).`,
  pickFolder: "Elegir carpeta…",
  rescan: "Reescanear",
  quickFolders: {
    downloads: "Descargas",
    desktop: "Escritorio",
    documents: "Documentos",
    pictures: "Imágenes",
  },
  scanningStatus: (files, bytes) => `Escaneando ${files} archivos · ${bytes}`,
  hashingStatus: "Comprobando duplicados…",
  dialogPickTitle: "Elegir carpeta para analizar",
  dialogPickMessage: "Sift escanea en solo lectura y nunca elimina archivos de forma permanente.",
  dialogPickBtn: "Analizar",
  dialogWhitelistTitle: "Proteger carpeta en lista blanca",
  dialogWhitelistBtn: "Proteger",
  obTitle: "Suelta una carpeta para analizar",
  obSub: "Analiza tamaños, fechas de acceso, duplicados y ordena archivos sueltos fácilmente.",
  obPick: "Elegir carpeta…",
  obQuickTitle: "Inicio rápido",
  obSafeFoot: "Escaneo de solo lectura · Solo mueve a la Papelera de macOS",
  clearTitle: "Todo limpio",
  clearSub: (d) =>
    d > 0
      ? `No hay archivos inactivos de más de ${d} días.`
      : "Esta carpeta está limpia, sin residuos detectados.",
  clearResetWheel: "Ver todo (0d)",
  clearGoOrg: "Probar Ordenar",
  back: "Atrás",
  settingsTitle: "Ajustes",
  reset: "Restablecer",
  done: "Listo",
  settingsSavedNote: "Guardado localmente · aplica al instante",
  secGeneral: "General y seguridad",
  langLabel: "Idioma",
  langSystem: (name) => `Sistema (${name})`,
  appearLabel: "Apariencia",
  auto: "Auto",
  light: "Claro",
  dark: "Oscuro",
  delPolicy: ["Política de borrado", "Nunca borra de forma permanente; usa la Papelera"],
  trashOnly: "Solo Papelera",
  secRules: "Reglas de análisis",
  secInstant: "Inmediato",
  rInstaller: ["Instaladores antiguos", "Días sin usar .dmg / .pkg / .xip"],
  rBuild: ["Cachés de compilación", "node_modules / target / .next"],
  rShot: ["Capturas antiguas", "Capturas y grabaciones (días)"],
  rStale: ["Archivos grandes inactivos", "Días sin cambios ni apertura"],
  rLarge: ["Umbral de archivo grande", "Marcar archivos mayores a"],
  rDup: ["Tamaño mín. duplicado", "Omitir archivos diminutos para mayor rapidez"],
  rHidden: ["Escanear archivos ocultos", ".DS_Store y ._* siempre se detectan"],
  unitDays: "d",
  secWhitelist: (n) => `Lista blanca (${n})`,
  addFolder: "Añadir",
  wlEmpty: "Sin rutas protegidas. Pasa sobre una fila y pulsa el icono de escudo.",
  wlBuiltin: "Protección integrada: /System · ~/.ssh · Keychains",
  wlEnabled: "Activo",
  categories: {
    installer: "Instalador antiguo",
    build_cache: "Caché de build",
    app_cache: "Caché de app",
    dev_cache: "Caché dev",
    app_log: "Registros",
    temp_log: "Residuo macOS",
    stale_large: "Archivo grande",
    old_screenshot: "Captura antigua",
    duplicate: "Duplicado",
    empty_dir: "Carpeta vacía",
  },
  badgeRebuildable: "Regenerable",
  badgeHasCopy: "Original a salvo",
  badgeSafe: "Seguro",
  badgeCheck: "Revisar",
  keptPrefix: "Conservado",
  explainCandidate: (item) => {
    switch (item.category) {
      case "build_cache":
        return item.safety === "safe"
          ? `Carpeta de compilación/dependencias regenerable (${item.name}), sin cambios en ${item.ageDaysModified} días. Segura para enviar a la Papelera.`
          : `Caché de compilación grande (${item.name}), modificada hace ${item.ageDaysModified} d. Se puede regenerar con tu gestor de paquetes.`;
      case "duplicate": {
        const keep = baseName(item.relatedKeepPath);
        return keep
          ? `Copia SHA-256 idéntica a «${keep}». El archivo original permanece intacto.`
          : "Copia SHA-256 idéntica. Seguro de eliminar manteniendo el original.";
      }
      case "installer":
        return item.safety === "safe"
          ? `Instalador macOS sin usar desde hace ${item.ageDaysModified} días. Suele ser seguro borrarlo tras instalar.`
          : `Instalador o archivo comprimido reciente (hace ${item.ageDaysModified} d). Confirma que ya no lo necesitas.`;
      case "temp_log":
        return item.name === ".DS_Store" || item.name.startsWith("._")
          ? "Archivo de metadatos de macOS Finder / AppleDouble. Seguro de eliminar."
          : `Archivo temporal, descarga incompleta o registro (actualizado hace ${item.ageDaysModified} d).`;
      case "old_screenshot":
        return `Captura o grabación creada hace ${item.ageDaysCreated} d, abierta hace ${item.ageDaysAccessed} d.`;
      case "stale_large":
        return `Archivo grande sin modificar en ${item.ageDaysModified} d (abierto hace ${item.ageDaysAccessed} d). Revísalo con Espacio antes de borrar.`;
      case "app_cache":
        return `Caché de aplicación de usuario (${item.name}), actualizada hace ${item.ageDaysModified} d. Las apps la regeneran automáticamente.`;
      case "dev_cache":
        return item.safety === "safe"
          ? `Caché de compilación o paquetes (${item.name}), sin cambios en ${item.ageDaysModified} d. Segura para enviar a la Papelera.`
          : `Archivo de desarrollo o caché de modelos grande (${item.name}). Confirma antes de moverla para evitar volver a descargarla.`;
      case "app_log":
        return `Registros de aplicación (${item.name}), actualizados hace ${item.ageDaysModified} d. Seguro de enviar a la Papelera.`;
      case "empty_dir":
        return `Carpeta vacía sin cambios desde hace ${item.ageDaysModified} días.`;
      default:
        return `Última modificación hace ${item.ageDaysModified} días.`;
    }
  },
  tScanDone: (files, sz) => `${files} archivos escaneados · ${sz} recuperables`,
  tTrashed: (n, sz) => `${n} elementos (${sz}) movidos a la Papelera`,
  tProtected: (name) => `«${name}» añadido a la lista blanca`,
  tSaved: "Ajustes guardados",
  tReset: "Reglas predeterminadas restauradas",
  tOrgDone: (n) => `${n} archivos ordenados de forma segura`,
  tUndoDone: (n) => `${n} archivos restaurados a su ubicación`,
  tSelectAll: (n) => `${n} elementos seleccionados`,
  recentFolders: "Recientes",
  removeFromBatch: "Quitar de la selección",
  tTrashedPartial: (trashed, failed, sz) =>
    `${trashed} elementos (${sz}) a la Papelera · ${failed} fallidos`,
  trashFailedTitle: (n) => `${n} elementos no se pudieron mover`,
  dismiss: "Cerrar",
  orgIncludeDirs: "Incluir carpetas",
  orgToggleGroup: (folder) => `Alternar todo en ${folder}`,
  undoDetail: (folder, count) => `Último: ${folder} (${count} archivos)`,
  dupGroupMeta: (copies, sz) => `${copies} copias · ${sz} recuperables`,
  dupKeep: "Conservar",
  dupKeepThis: "Conservar este",
  winMinimize: "Minimizar",
  winMaximize: "Maximizar",
  winRestore: "Restaurar",
  winClose: "Cerrar",
  winQuickClean: "Limpieza rápida de C:",
  winQuickCleanSub: "Temporales, caché de navegador y dev, instaladores",
  explorer: "Explorador",
};
