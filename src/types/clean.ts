export type AppMode = "clean" | "organize";
export type OrganizeStrategy = "by_type" | "by_date" | "hybrid";

export const SYSTEM_CACHES_PATH = "@system-caches";
export const SMART_CHECKUP_PATH = "@smart-checkup";

export type CleanFilter = "all" | "safe" | "large" | "dup";
export type CleanSort = "size" | "oldest";

export interface CleanCategoryChip {
  key: string;
  bytes: number;
  count: number;
  isReview?: boolean;
}

export interface UnifiedRowItem {
  path: string;
  relPath: string;
  name: string;
  size: number;
  isDir: boolean;
  category: string;
  safety: "safe" | "review" | "large";
  createdAt: string;
  modifiedAt: string;
  accessedAt: string;
  ageDaysCreated: number;
  ageDaysModified: number;
  ageDaysAccessed: number;
  relatedKeepPath?: string;
  sharePct?: number;
}
