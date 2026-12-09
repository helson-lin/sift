import React, { memo } from "react";
import type { OrganizeGroupSummary } from "../../mygo";
import type { Messages } from "../../i18n";
import type { OrganizeStrategy } from "../../types/clean";
import { formatBytes } from "../../utils/format";

interface OrganizeSidebarProps {
  strategy: OrganizeStrategy;
  onChangeStrategy: (next: OrganizeStrategy) => void;
  organizeDirs: boolean;
  onToggleOrganizeDirs: () => void;
  activeOrganizeCount: number;
  groups: OrganizeGroupSummary[];
  t: Messages;
}

export const OrganizeSidebar: React.FC<OrganizeSidebarProps> = memo(({
  strategy,
  onChangeStrategy,
  organizeDirs,
  onToggleOrganizeDirs,
  activeOrganizeCount,
  groups,
  t,
}) => {
  const maxSize = Math.max(1, ...groups.map((g) => g.totalSize));

  return (
    <>
      <div className="d-panel">
        <div
          className="flex items-center justify-between mb-1.5 text-[11px]"
          style={{ color: "var(--ink-2)" }}
        >
          <span>{t.orgStrategyTitle}</span>
          <span className="font-semibold tabular" style={{ color: "var(--ink-1)" }}>
            {t.orgStat(activeOrganizeCount, groups.length)}
          </span>
        </div>
        <div className="d-seg-track three" role="group" aria-label={t.orgStrategyTitle}>
          {(
            [
              ["by_type", t.byType],
              ["by_date", t.byDate],
              ["hybrid", t.hybrid],
            ] as Array<[OrganizeStrategy, string]>
          ).map(([st, lbl]) => (
            <button
              key={st}
              type="button"
              aria-pressed={strategy === st}
              className={`d-seg-btn ${strategy === st ? "active" : ""}`}
              onClick={() => onChangeStrategy(st)}
            >
              {lbl}
            </button>
          ))}
        </div>
        <div
          className="flex items-center justify-between gap-2 mt-2 pt-2 text-[11.5px]"
          style={{ borderTop: "1px solid var(--line-subtle)" }}
        >
          <span style={{ color: "var(--ink-2)" }}>{t.orgIncludeDirs}</span>
          <button
            type="button"
            role="switch"
            aria-label={t.orgIncludeDirs}
            aria-checked={organizeDirs}
            onClick={onToggleOrganizeDirs}
            className={`d-switch ${organizeDirs ? "on" : ""}`}
          />
        </div>
      </div>

      {/* Wide-Mode Organize Target Folder Distribution */}
      {groups.length > 0 && (
        <div className="d-wide-only d-panel flex-col gap-2" style={{ padding: "10px 11px" }}>
          {groups.map((grp) => {
            const pct = Math.max(4, Math.min(100, (grp.totalSize / maxSize) * 100));
            return (
              <div key={grp.folderName} className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2 text-[11.5px]">
                  <span className="truncate font-medium" style={{ color: "var(--ink-1)" }}>
                    {grp.folderName}
                  </span>
                  <span className="text-[10.5px] tabular shrink-0" style={{ color: "var(--ink-3)" }}>
                    {t.wheelSummary(grp.fileCount, formatBytes(grp.totalSize))}
                  </span>
                </div>
                <div
                  className="h-[3px] w-full rounded-full overflow-hidden"
                  style={{ background: "var(--surface-muted)" }}
                >
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${pct}%`,
                      background: "var(--emerald)",
                      opacity: 0.65,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
});
