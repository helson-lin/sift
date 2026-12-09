import React from "react";
import { Archive, Copy, Disc, File, Film, Folder, HardDrive } from "lucide-react";
import type { Messages } from "../../i18n";
import type { UnifiedRowItem } from "../../types/clean";
import { folderBaseName } from "../../utils/format";

export function renderItemIcon(item: UnifiedRowItem) {
  if (item.category === "duplicate") return <Copy size={13} strokeWidth={1.75} />;
  if (item.category === "installer") return <Disc size={13} strokeWidth={1.75} />;
  if (item.category === "old_screenshot") return <Film size={13} strokeWidth={1.75} />;
  if (item.category === "app_cache" || item.category === "dev_cache") {
    return <HardDrive size={13} strokeWidth={1.75} />;
  }
  if (item.isDir) return <Folder size={13} strokeWidth={1.75} />;
  const lower = item.name.toLowerCase();
  if (
    lower.endsWith(".zip") ||
    lower.endsWith(".tar") ||
    lower.endsWith(".gz") ||
    lower.endsWith(".rar") ||
    lower.endsWith(".7z")
  ) {
    return <Archive size={13} strokeWidth={1.75} />;
  }
  if (lower.endsWith(".mp4") || lower.endsWith(".mov") || lower.endsWith(".mkv")) {
    return <Film size={13} strokeWidth={1.75} />;
  }
  return <File size={13} strokeWidth={1.75} />;
}

export function getImportanceBadge(item: UnifiedRowItem, t: Messages): {
  label: string;
  tone: "emerald" | "amber" | "neutral";
} | null {
  if (item.safety === "large") {
    return null;
  }
  if (item.safety !== "safe") {
    return { label: t.badgeCheck, tone: "amber" };
  }
  if (item.category === "build_cache" || item.category === "dev_cache" || item.category === "app_cache") {
    return { label: t.badgeRebuildable, tone: "emerald" };
  }
  if (item.category === "duplicate") {
    return { label: t.badgeHasCopy, tone: "emerald" };
  }
  return { label: t.badgeSafe, tone: "emerald" };
}

export function formatContextPath(item: UnifiedRowItem, t: Messages): string {
  if (item.category === "duplicate" && item.relatedKeepPath) {
    const parts = item.relatedKeepPath.split(/[/\\]/).filter(Boolean);
    const shortKeep =
      parts.length >= 2
        ? `${parts[parts.length - 2]}/${parts[parts.length - 1]}`
        : folderBaseName(item.relatedKeepPath);
    return `${t.keptPrefix}: ${shortKeep}`;
  }
  if (item.safety === "large" && item.sharePct !== undefined && item.sharePct >= 0.5) {
    const pctStr = item.sharePct >= 10 ? `${Math.round(item.sharePct)}%` : `${item.sharePct.toFixed(1)}%`;
    return t.largeFileShare(pctStr);
  }
  if (item.relPath.includes("/") || item.relPath.includes("\\")) {
    const parts = item.relPath.split(/[/\\]/).filter(Boolean);
    if (parts.length >= 3) {
      return `${parts[parts.length - 3]}/${parts[parts.length - 2]}`;
    }
    if (parts.length === 2) {
      return parts[0] ?? "";
    }
  }
  return t.categories[item.category] ?? item.relPath;
}
