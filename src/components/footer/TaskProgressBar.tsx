import React from "react";
import type { TaskProgress } from "../../mygo";
import type { Messages } from "../../i18n";

interface TaskProgressBarProps {
  taskProgress: TaskProgress;
  onCancelTask: () => void;
  t: Messages;
}

export const TaskProgressBar: React.FC<TaskProgressBarProps> = ({
  taskProgress,
  onCancelTask,
  t,
}) => {
  const pct =
    taskProgress.total > 0
      ? Math.round((taskProgress.done / taskProgress.total) * 100)
      : 0;
  const label =
    taskProgress.kind === "trash"
      ? t.movingProg(taskProgress.done, taskProgress.total)
      : t.orgProg(taskProgress.done, taskProgress.total);

  return (
    <footer
      className="h-[56px] px-3 flex items-center justify-between gap-2.5 shrink-0 z-10"
      style={{
        borderTop: "1px solid var(--line-subtle)",
        background: "var(--surface)",
      }}
    >
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        <div
          className="flex justify-between text-[11.5px] font-medium tabular"
          style={{ color: "var(--ink-1)" }}
        >
          <span className="truncate">{label}</span>
          <span style={{ color: "var(--ink-3)" }}>{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={label}
          aria-valuenow={pct}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1 rounded-full overflow-hidden"
          style={{ background: "var(--surface-muted)" }}
        >
          <div
            className="h-full rounded-full transition-[width] duration-100 ease-linear"
            style={{ width: `${pct}%`, background: "var(--accent)" }}
          />
        </div>
      </div>
      <button type="button" className="d-btn d-btn-secondary" onClick={onCancelTask}>
        {t.cancel}
      </button>
    </footer>
  );
};
