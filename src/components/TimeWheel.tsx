import React, { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Locale, Messages } from "../i18n";
import { formatBytes } from "../utils/format";
import {
  DEFAULT_CAL_WEEKS,
  HEAT_LEGEND_VARS,
  HEAT_LEVEL_VARS,
  MAX_SCALE_DAYS,
  PRESETS,
  buildHeatmapGrid,
  computeGridSpec,
  computeHeatmapGeometry,
  daysToX,
  drawHeatmapCanvas,
  getCellLevel,
  hitTestHeatmapCell,
  xToDays,
  type GridSpec,
  type HeatCell,
  type HeatmapGeometry,
  type WheelPip,
} from "./time-wheel/heatmapRenderer";

export type { WheelPip } from "./time-wheel/heatmapRenderer";

interface TimeWheelProps {
  cutoffDays: number;
  onChangeDays: (days: number) => void;
  pips: WheelPip[];
  matchedCount: number;
  matchedBytes: number;
  isDark: boolean;
  locale: Locale;
  t: Messages;
}

export const TimeWheel: React.FC<TimeWheelProps> = memo(({
  cutoffDays,
  onChangeDays,
  pips,
  matchedCount,
  matchedBytes,
  isDark,
  locale,
  t,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const daysSpanRef = useRef<HTMLSpanElement | null>(null);
  const summarySpanRef = useRef<HTMLSpanElement | null>(null);

  const floatDaysRef = useRef<number>(Math.min(MAX_SCALE_DAYS, Math.max(0, cutoffDays)));
  const hoverKeyRef = useRef<string>("");
  const animRafRef = useRef<number | null>(null);
  const resizeRafRef = useRef<number | null>(null);
  const lastCommitTsRef = useRef<number>(0);
  const trailingTimerRef = useRef<number | null>(null);

  const [gridSpec, setGridSpec] = useState<GridSpec>({
    archiveCols: 2,
    calWeeks: DEFAULT_CAL_WEEKS,
  });
  const gridSpecRef = useRef<GridSpec>(gridSpec);
  gridSpecRef.current = gridSpec;
  const [hoveredCell, setHoveredCell] = useState<HeatCell | null>(null);
  const [dragging, setDragging] = useState(false);

  const { archiveCols, calWeeks } = gridSpec;
  const totalCols = archiveCols + calWeeks;

  const { grid, maxLogScore, monthMarks, calMaxDays } = useMemo(
    () => buildHeatmapGrid(pips, locale, archiveCols, calWeeks),
    [pips, locale, archiveCols, calWeeks],
  );

  const dragRef = useRef({
    active: false,
    moved: false,
    startX: 0,
    downCell: null as HeatCell | null,
  });

  useEffect(() => {
    if (!dragRef.current.active && !animRafRef.current) {
      floatDaysRef.current = Math.min(MAX_SCALE_DAYS, Math.max(0, cutoffDays));
    }
  }, [cutoffDays]);

  useEffect(() => {
    return () => {
      if (animRafRef.current) cancelAnimationFrame(animRafRef.current);
      if (resizeRafRef.current) cancelAnimationFrame(resizeRafRef.current);
      if (trailingTimerRef.current) window.clearTimeout(trailingTimerRef.current);
    };
  }, []);

  const updateReadoutDom = useCallback(
    (dInt: number) => {
      if (daysSpanRef.current) {
        daysSpanRef.current.textContent = t.wheelDays(dInt);
      }
      if (summarySpanRef.current) {
        let count = 0;
        let bytes = 0;
        for (let i = 0; i < pips.length; i++) {
          const p = pips[i];
          if (p && p.days >= dInt) {
            count++;
            bytes += p.size;
          }
        }
        summarySpanRef.current.textContent = t.wheelSummary(count, formatBytes(bytes));
      }
    },
    [pips, t],
  );

  const commitDays = useCallback(
    (dInt: number, immediate = false) => {
      if (trailingTimerRef.current) {
        window.clearTimeout(trailingTimerRef.current);
        trailingTimerRef.current = null;
      }
      const now = performance.now();
      if (!immediate && now - lastCommitTsRef.current < 75) {
        trailingTimerRef.current = window.setTimeout(() => {
          trailingTimerRef.current = null;
          lastCommitTsRef.current = performance.now();
          startTransition(() => {
            onChangeDays(dInt);
          });
        }, 90);
        return;
      }
      lastCommitTsRef.current = now;
      startTransition(() => {
        onChangeDays(dInt);
      });
    },
    [onChangeDays],
  );

  const draw = useCallback(
    (currentFloatDays: number) => {
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;

      const rect = stage.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w <= 0 || h <= 0) return;

      const dpr = Math.min(window.devicePixelRatio || 2, 2);
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      drawHeatmapCanvas(ctx, {
        w,
        h,
        dpr,
        currentFloatDays,
        archiveCols,
        calWeeks,
        totalCols,
        calMaxDays,
        maxLogScore,
        grid,
        monthMarks,
        hoverKey: hoverKeyRef.current,
        dragActive: dragRef.current.active,
        locale,
        t,
      });
    },
    [archiveCols, calMaxDays, calWeeks, grid, isDark, locale, maxLogScore, monthMarks, t, totalCols],
  );

  const drawRef = useRef(draw);
  drawRef.current = draw;

  useLayoutEffect(() => {
    draw(floatDaysRef.current);
  }, [draw, cutoffDays, dragging]);

  useEffect(() => {
    const id = requestAnimationFrame(() => drawRef.current(floatDaysRef.current));
    return () => cancelAnimationFrame(id);
  }, [isDark]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    const syncSize = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width);
      const h = Math.round(rect.height);
      if (w <= 0 || h <= 0) return;

      const next = computeGridSpec(w, h);
      const cur = gridSpecRef.current;
      if (cur.archiveCols !== next.archiveCols || cur.calWeeks !== next.calWeeks) {
        gridSpecRef.current = next;
        setGridSpec(next);
        return;
      }

      if (resizeRafRef.current) cancelAnimationFrame(resizeRafRef.current);
      resizeRafRef.current = requestAnimationFrame(() => {
        resizeRafRef.current = null;
        drawRef.current(floatDaysRef.current);
      });
    };

    syncSize();
    const ro = new ResizeObserver(syncSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const animateTo = useCallback(
    (targetDays: number) => {
      if (animRafRef.current) cancelAnimationFrame(animRafRef.current);
      const clampedTarget = Math.max(0, Math.min(MAX_SCALE_DAYS, Math.round(targetDays)));
      const start = floatDaysRef.current;
      const diff = clampedTarget - start;
      if (Math.abs(diff) < 0.05) {
        floatDaysRef.current = clampedTarget;
        draw(clampedTarget);
        updateReadoutDom(clampedTarget);
        commitDays(clampedTarget, true);
        return;
      }
      const t0 = performance.now();

      const step = (now: number) => {
        const p = Math.min(1, (now - t0) / 180);
        const next = start + diff * (1 - Math.pow(1 - p, 3));
        floatDaysRef.current = next;
        draw(next);
        updateReadoutDom(Math.round(next));
        if (p < 1) {
          animRafRef.current = requestAnimationFrame(step);
        } else {
          animRafRef.current = null;
          floatDaysRef.current = clampedTarget;
          draw(clampedTarget);
          updateReadoutDom(clampedTarget);
          commitDays(clampedTarget, true);
        }
      };
      animRafRef.current = requestAnimationFrame(step);
    },
    [draw, updateReadoutDom, commitDays],
  );

  const hitTestPointer = useCallback(
    (clientX: number, clientY: number): { x: number; cell: HeatCell | null; geom: HeatmapGeometry } | null => {
      const stage = stageRef.current;
      if (!stage) return null;
      const rect = stage.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const geom = computeHeatmapGeometry(rect.width, rect.height, archiveCols, totalCols);
      const hit = hitTestHeatmapCell(x, y, geom, grid, archiveCols, totalCols);
      return { x, cell: hit, geom };
    },
    [archiveCols, grid, totalCols],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    if (animRafRef.current) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    const hit = hitTestPointer(e.clientX, e.clientY);
    if (!hit) return;

    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      downCell: hit.cell,
    };
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);

    const nextDays = xToDays(hit.x, hit.geom, archiveCols, calMaxDays);
    floatDaysRef.current = nextDays;
    draw(nextDays);
    const rounded = Math.round(nextDays);
    updateReadoutDom(rounded);
    commitDays(rounded, false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const hit = hitTestPointer(e.clientX, e.clientY);
    if (!hit) return;

    const nextKey = hit.cell ? `${hit.cell.col}:${hit.cell.row}` : "";
    if (nextKey !== hoverKeyRef.current) {
      hoverKeyRef.current = nextKey;
      setHoveredCell(hit.cell);
      if (!dragRef.current.active) {
        draw(floatDaysRef.current);
      }
    }

    if (!dragRef.current.active) return;
    if (Math.abs(e.clientX - dragRef.current.startX) > 4) {
      dragRef.current.moved = true;
    }

    const nextDays = xToDays(hit.x, hit.geom, archiveCols, calMaxDays);
    floatDaysRef.current = nextDays;
    draw(nextDays);
    const rounded = Math.round(nextDays);
    updateReadoutDom(rounded);
    commitDays(rounded, false);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active) return;
    const { moved, downCell } = dragRef.current;
    dragRef.current.active = false;
    setDragging(false);

    const hit = hitTestPointer(e.clientX, e.clientY);
    let target = hit ? xToDays(hit.x, hit.geom, archiveCols, calMaxDays) : floatDaysRef.current;

    if (!moved && downCell) {
      if (downCell.kind === "older1y") {
        target = MAX_SCALE_DAYS;
      } else if (downCell.kind === "older6m") {
        target = downCell.count > 0 ? downCell.minDay : calMaxDays;
      } else {
        target = Math.max(0, downCell.daysAgo);
      }
    } else if (hit) {
      for (const preset of PRESETS) {
        const px = daysToX(preset, hit.geom, archiveCols, calMaxDays);
        if (Math.abs(hit.x - px) <= 5) {
          target = preset;
          break;
        }
      }
    }

    const finalDays = Math.max(0, Math.min(MAX_SCALE_DAYS, Math.round(target)));
    floatDaysRef.current = finalDays;
    draw(finalDays);
    updateReadoutDom(finalDays);
    commitDays(finalDays, true);
  };

  const handlePointerLeave = () => {
    if (hoverKeyRef.current !== "") {
      hoverKeyRef.current = "";
      setHoveredCell(null);
      draw(floatDaysRef.current);
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (animRafRef.current) {
      cancelAnimationFrame(animRafRef.current);
      animRafRef.current = null;
    }
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    const next = Math.max(0, Math.min(MAX_SCALE_DAYS, floatDaysRef.current - delta * 0.25));
    floatDaysRef.current = next;
    draw(next);
    const rounded = Math.round(next);
    updateReadoutDom(rounded);
    commitDays(rounded, false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const cur = Math.round(floatDaysRef.current);
    if (e.shiftKey) {
      if (e.key === "ArrowLeft") {
        const nextOlder = PRESETS.find((p) => p > cur) ?? MAX_SCALE_DAYS;
        animateTo(nextOlder);
      } else {
        const nextNewer = [...PRESETS].reverse().find((p) => p < cur) ?? 0;
        animateTo(nextNewer);
      }
      return;
    }
    const step = cur < 30 ? 2 : 7;
    const next =
      e.key === "ArrowLeft"
        ? Math.min(MAX_SCALE_DAYS, cur + step)
        : Math.max(0, cur - step);
    animateTo(next);
  };

  const hoveredSwatchColor = hoveredCell
    ? hoveredCell.count > 0
      ? HEAT_LEVEL_VARS[getCellLevel(hoveredCell.bytes, maxLogScore)]
      : "var(--heat-empty)"
    : null;

  return (
    <div className="d-panel" style={{ padding: "10px 11px 9px" }}>
      {/* Header: Hover Date Probe OR Calm Title on left | Cutoff Pill + Summary on right */}
      <div
        className="flex items-center justify-between gap-2 mb-2 text-[11px] h-[18px]"
        style={{ color: "var(--ink-2)" }}
      >
        {hoveredCell ? (
          <span
            className="inline-flex items-center gap-1.5 font-mono-ui text-[10.5px] font-medium tabular truncate"
            style={{ color: hoveredCell.count > 0 ? "var(--ink-1)" : "var(--ink-3)" }}
          >
            <span
              className="inline-block w-[7px] h-[7px] rounded-[2px] shrink-0"
              style={{
                background: hoveredSwatchColor ?? "transparent",
                boxShadow: "inset 0 0 0 0.75px var(--heat-swatch-rim)",
              }}
            />
            <span className="truncate">
              {hoveredCell.kind !== "daily"
                ? t.wheelHoverOlder(
                    hoveredCell.minDay === Infinity
                      ? hoveredCell.kind === "older1y"
                        ? MAX_SCALE_DAYS
                        : calMaxDays
                      : hoveredCell.minDay,
                    hoveredCell.maxDay < 0
                      ? hoveredCell.kind === "older1y"
                        ? MAX_SCALE_DAYS
                        : MAX_SCALE_DAYS - 1
                      : hoveredCell.maxDay,
                    hoveredCell.count,
                    formatBytes(hoveredCell.bytes),
                  )
                : t.wheelHoverDate(
                    hoveredCell.dateLabel,
                    hoveredCell.daysAgo,
                    hoveredCell.count,
                    formatBytes(hoveredCell.bytes),
                  )}
            </span>
          </span>
        ) : (
          <span className="font-medium tracking-[-0.005em] truncate">{t.wheelTitle}</span>
        )}

        <span className="inline-flex items-center gap-1.5 shrink-0">
          <span
            ref={daysSpanRef}
            className="font-mono-ui text-[10.5px] font-semibold tabular px-1.5 py-[1px] rounded-[4px]"
            style={{
              background: "var(--emerald-soft)",
              color: "var(--emerald)",
            }}
          >
            {t.wheelDays(cutoffDays)}
          </span>
          <span
            ref={summarySpanRef}
            className="text-[11px] tabular"
            style={{ color: "var(--ink-2)" }}
          >
            {t.wheelSummary(matchedCount, formatBytes(matchedBytes))}
          </span>
        </span>
      </div>

      {/* Borderless Direct-on-Surface Heatmap Canvas (zero box-in-box clutter) */}
      <div
        ref={stageRef}
        role="slider"
        tabIndex={0}
        aria-label={t.wheelTitle}
        aria-valuemin={0}
        aria-valuemax={MAX_SCALE_DAYS}
        aria-valuenow={cutoffDays}
        aria-valuetext={t.wheelDays(cutoffDays)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onWheel={handleWheel}
        onKeyDown={handleKeyDown}
        className="d-heat-stage relative cursor-ew-resize touch-none outline-none rounded-[6px] focus-visible:ring-1 focus-visible:ring-[var(--ink-2)]"
      >
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>

      {/* Bottom Bar: Porcelain Micro-Legend + Unified Segmented Preset Strip */}
      <div
        className="mt-1.5 pt-2 flex items-center justify-between gap-1.5"
        style={{ borderTop: "1px solid var(--line-subtle)" }}
      >
        <div
          className="inline-flex items-center gap-[2.5px] text-[9.5px] shrink-0"
          style={{ color: "var(--ink-3)" }}
        >
          <span className="mr-0.5">{t.heatLess}</span>
          {HEAT_LEGEND_VARS.map((sw, idx) => (
            <span
              key={idx}
              className="inline-block w-[8px] h-[8px] rounded-[2px]"
              style={{
                background: sw.bg,
                boxShadow: `inset 0 0 0 0.75px ${sw.rim}`,
              }}
            />
          ))}
          <span className="ml-0.5">{t.heatMore}</span>
        </div>

        <div
          className="inline-flex items-center p-[2px] rounded-[6px] min-w-0"
          style={{
            background: "var(--surface-muted)",
            border: "1px solid var(--line-subtle)",
          }}
        >
          {PRESETS.map((d) => {
            const active = cutoffDays === d;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={active}
                onClick={() => animateTo(d)}
                className="font-mono-ui text-[9.5px] leading-none px-[4.5px] py-[4px] rounded-[4px] border-none cursor-pointer whitespace-nowrap transition-all"
                style={{
                  background: active ? "var(--surface)" : "transparent",
                  color: active ? "var(--ink-1)" : "var(--ink-3)",
                  fontWeight: active ? 600 : 500,
                  boxShadow: active ? "var(--shadow-thumb)" : "none",
                }}
              >
                {t.wheelPreset(d)}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});
