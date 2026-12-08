export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unitIdx = 0;
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024;
    unitIdx++;
  }
  const decimals = unitIdx === 0 ? 0 : value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(decimals)} ${units[unitIdx]}`;
}

const shortDateFmtCache = new Map<string, Intl.DateTimeFormat>();

export function formatShortDate(iso: string, locale?: string): string {
  if (!iso) return "-";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  if (locale) {
    try {
      let fmt = shortDateFmtCache.get(locale);
      if (!fmt) {
        fmt = new Intl.DateTimeFormat(locale, {
          year: "numeric",
          month: "short",
          day: "numeric",
        });
        shortDateFmtCache.set(locale, fmt);
      }
      return fmt.format(d);
    } catch {
      // fall back to ISO date
    }
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function folderBaseName(fullPath: string): string {
  if (!fullPath) return "";
  if (/^[A-Za-z]:[\\/]*$/.test(fullPath)) {
    return `${fullPath.slice(0, 2)}\\`;
  }
  const trimmed = fullPath.replace(/[/\\]+$/, "");
  const idx = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"));
  return idx >= 0 ? trimmed.slice(idx + 1) || "/" : trimmed;
}

export function compactHomePath(fullPath: string): string {
  const mac = fullPath.match(/^\/Users\/[^/]+(\/.*)?$/);
  if (mac) {
    return `~${mac[1] ?? ""}`;
  }
  const linux = fullPath.match(/^\/home\/[^/]+(\/.*)?$/);
  if (linux) {
    return `~${linux[1] ?? ""}`;
  }
  const win = fullPath.match(/^[A-Za-z]:\\Users\\[^\\]+(\\.*)?$/i);
  if (win) {
    return `~${win[1] ?? ""}`;
  }
  return fullPath;
}
