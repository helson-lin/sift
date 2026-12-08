import React, { memo, startTransition, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatCompactDay, getShortMonths, type Locale, type Messages } from "../i18n";
import { formatBytes } from "../utils/format";

export interface WheelPip {
  days: number;
  size: number;
  isReview: boolean;
}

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

interface HeatCell {
  col: number; // archive col(s) on left, followed by daily calendar weeks
  row: number; // 0..6 (Sun..Sat for daily; bottom-to-top buckets for archive)
  kind: "older1y" | "older6m" | "daily";
  daysAgo: number;
  minDay: number;
  maxDay: number;
  dateLabel: string;
  bytes: number;
  count: number;
  isFuture: boolean;
}

interface GridSpec {
  archiveCols: 1 | 2;
  calWeeks: number;
}

const DEFAULT_CAL_WEEKS = 26; // ~6 months at compact 400px width
const MAX_CAL_WEEKS = 52; // full 1-year daily calendar when wide
const ROWS = 7;
const MAX_SCALE_DAYS = 365;
const PRESETS = [0, 14, 30, 90, 180, 365] as const;

const PAD_X = 2;
const DIVIDER_EXTRA = 8; // extra breathing room between archive block and daily calendar
const TOP_LABEL_H = 18;
const BOTTOM_PAD = 6;

function computeGridSpec(w: number, h: number): GridSpec {
  const usableH = Math.max(1, h - TOP_LABEL_H - BOTTOM_PAD);
  const availW = Math.max(1, w - PAD_X * 2 - DIVIDER_EXTRA);
  const fullYearCols = 1 + MAX_CAL_WEEKS; // 1 archive col (1y+) + 52 daily weeks

  const maxCellAtGap3 = Math.floor((usableH - (ROWS - 1) * 3) / ROWS);
  const maxCellAtGap4 = Math.floor((usableH - (ROWS - 1) * 4) / ROWS);

  let gap = 3;
  let cell = Math.max(7, Math.min(9, maxCellAtGap3));

  if (availW >= fullYearCols * 15 - 4 && maxCellAtGap4 >= 11) {
    cell = 11;
    gap = 4;
  } else if (availW >= fullYearCols * 14 - 4 && maxCellAtGap4 >= 10) {
    cell = 10;
    gap = 4;
  } else if (availW >= fullYearCols * 13 - 3 && maxCellAtGap3 >= 10) {
    cell = 10;
    gap = 3;
  }

  let pitch = cell + gap;
  let maxCols = Math.floor((availW + gap) / pitch);

  if (maxCols < 26 && cell > 8) {
    cell = 8;
    pitch = cell + gap;
    maxCols = Math.floor((availW + gap) / pitch);
  }

  const clampedCols = Math.max(24, Math.min(fullYearCols, maxCols));
  if (clampedCols >= fullYearCols) {
    return { archiveCols: 1, calWeeks: MAX_CAL_WEEKS };
  }
  return {
    archiveCols: 2,
    calWeeks: Math.max(22, Math.min(MAX_CAL_WEEKS - 2, clampedCols - 2)),
  };
}

interface HeatmapThemeTokens {
  surface: string;
  axis: string;
  divider: string;
  hoverRing: string;
  emptyActive: string;
  emptyActiveRim: string;
  emptyInactive: string;
  emptyInactiveRim: string;
  levels: readonly [string, string, string, string];
  levelRims: readonly [string, string, string, string];
  muted: readonly [string, string, string, string];
  mutedRim: string;
  stem: string;
  stemActive: string;
  stemHalo: string;
  stemShadow: string;
}

const HEAT_LEVEL_VARS = [
  "var(--heat-l1)",
  "var(--heat-l2)",
  "var(--heat-l3)",
  "var(--heat-l4)",
] as const;

const HEAT_LEGEND_VARS = [
  { bg: "var(--heat-empty)", rim: "var(--heat-empty-rim)" },
  { bg: "var(--heat-l1)", rim: "var(--heat-l1-rim)" },
  { bg: "var(--heat-l2)", rim: "var(--heat-l2-rim)" },
  { bg: "var(--heat-l3)", rim: "var(--heat-l3-rim)" },
  { bg: "var(--heat-l4)", rim: "var(--heat-l4-rim)" },
] as const;

function readHeatmapTokens(): HeatmapThemeTokens {
  const s = getComputedStyle(document.documentElement);
  const v = (name: string) => s.getPropertyValue(name).trim();
  return {
    surface: v("--surface"),
    axis: v("--heat-axis"),
    divider: v("--heat-divider"),
    hoverRing: v("--heat-hover-ring"),
    emptyActive: v("--heat-empty"),
    emptyActiveRim: v("--heat-empty-rim"),
    emptyInactive: v("--heat-empty-muted"),
    emptyInactiveRim: v("--heat-empty-muted-rim"),
    levels: [v("--heat-l1"), v("--heat-l2"), v("--heat-l3"), v("--heat-l4")],
    levelRims: [v("--heat-l1-rim"), v("--heat-l2-rim"), v("--heat-l3-rim"), v("--heat-l4-rim")],
    muted: [v("--heat-muted-1"), v("--heat-muted-2"), v("--heat-muted-3"), v("--heat-muted-4")],
    mutedRim: v("--heat-muted-rim"),
    stem: v("--heat-stem"),
    stemActive: v("--heat-stem-active"),
    stemHalo: v("--heat-stem-halo"),
    stemShadow: v("--heat-stem-shadow"),
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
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

  // Build archive column(s) + fluid daily weeks (22..52 weeks) filling the stage width cleanly
  const { grid, maxLogScore, monthMarks, calMaxDays } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayMs = today.getTime();
    const todayYear = today.getFullYear();
    const todayDow = today.getDay(); // 0=Sun .. 6=Sat

    // Oldest daily cell is Sunday of the leftmost week
    const oldestDailyDay = (calWeeks - 1) * 7 + todayDow;
    const dailySpanDays = oldestDailyDay + 1;

    const cells: HeatCell[][] = Array.from({ length: totalCols }, (_, col) =>
      Array.from({ length: ROWS }, (_, row) => {
        if (col === 0) {
          return {
            col,
            row,
            kind: "older1y",
            daysAgo: MAX_SCALE_DAYS,
            minDay: Infinity,
            maxDay: -1,
            dateLabel: "1y+",
            bytes: 0,
            count: 0,
            isFuture: false,
          };
        }
        if (archiveCols === 2 && col === 1) {
          return {
            col,
            row,
            kind: "older6m",
            daysAgo: dailySpanDays,
            minDay: Infinity,
            maxDay: -1,
            dateLabel: "6m+",
            bytes: 0,
            count: 0,
            isFuture: false,
          };
        }
        const weekIdx = col - archiveCols; // 0 .. calWeeks-1
        const daysAgo = (calWeeks - 1 - weekIdx) * 7 + (todayDow - row);
        const isFuture = daysAgo < 0;
        const dt = new Date(todayMs - Math.max(0, daysAgo) * 86_400_000);
        return {
          col,
          row,
          kind: "daily",
          daysAgo,
          minDay: daysAgo,
          maxDay: daysAgo,
          dateLabel: formatCompactDay(dt, todayYear, locale),
          bytes: 0,
          count: 0,
          isFuture,
        };
      }),
    );

    for (let i = 0; i < pips.length; i++) {
      const p = pips[i];
      if (!p) continue;
      const d = Math.max(0, p.days);
      let cell: HeatCell | undefined;

      if (d >= MAX_SCALE_DAYS || (archiveCols === 1 && d >= dailySpanDays)) {
        // Col 0: >=1y (or >=52w when full-year calendar is shown), stacked upward by quarter
        const baseDay = archiveCols === 1 ? Math.min(MAX_SCALE_DAYS, dailySpanDays) : MAX_SCALE_DAYS;
        const q = Math.floor(Math.max(0, d - baseDay) / 90);
        const row = Math.max(0, Math.min(ROWS - 1, ROWS - 1 - q));
        cell = cells[0]?.[row];
        if (cell) {
          if (d < cell.minDay) cell.minDay = d;
          if (d > cell.maxDay) cell.maxDay = d;
          cell.daysAgo = cell.minDay;
        }
      } else if (archiveCols === 2 && d >= dailySpanDays) {
        // Col 1: dailySpanDays..364d, stacked upward across 7 rows
        const step = Math.floor(((d - dailySpanDays) / Math.max(1, MAX_SCALE_DAYS - dailySpanDays)) * ROWS);
        const row = Math.max(0, Math.min(ROWS - 1, ROWS - 1 - step));
        cell = cells[1]?.[row];
        if (cell) {
          if (d < cell.minDay) cell.minDay = d;
          if (d > cell.maxDay) cell.maxDay = d;
          cell.daysAgo = cell.minDay;
        }
      } else {
        const diffFromToday = todayDow - d;
        const weekOffset = Math.floor(diffFromToday / 7);
        const col = totalCols - 1 + weekOffset;
        const row = ((diffFromToday % 7) + 7) % 7;
        cell = cells[col]?.[row];
      }

      if (!cell || cell.isFuture) continue;
      cell.bytes += p.size;
      cell.count++;
    }

    let maxLog = 4.2;
    for (let c = 0; c < totalCols; c++) {
      for (let r = 0; r < ROWS; r++) {
        const cell = cells[c]?.[r];
        if (cell && cell.count > 0) {
          const s = Math.log10(Math.max(cell.bytes, 4096) + 1024);
          if (s > maxLog) maxLog = s;
        }
      }
    }

    // Month markers across the active daily calendar
    const marks: { col: number; month: number }[] = [];
    let prevMonth = -1;
    for (let col = archiveCols; col < totalCols; col++) {
      const weekIdx = col - archiveCols;
      const daysAgoStart = Math.max(0, (calWeeks - 1 - weekIdx) * 7 + todayDow);
      const dt = new Date(todayMs - daysAgoStart * 86_400_000);
      const m = dt.getMonth();
      if (m !== prevMonth) {
        marks.push({ col, month: m });
        prevMonth = m;
      }
    }

    return {
      grid: cells,
      maxLogScore: maxLog,
      monthMarks: marks,
      calMaxDays: dailySpanDays,
    };
  }, [pips, locale, archiveCols, calWeeks, totalCols]);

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

  // Strict integer CSS pixel grid matched to active gridSpec — zero sub-pixel shimmer & zero side voids
  const getGeometry = useCallback(
    (w: number, h: number) => {
      const usableH = Math.max(1, h - TOP_LABEL_H - BOTTOM_PAD);
      const availW = Math.max(1, w - PAD_X * 2 - DIVIDER_EXTRA);

      const maxCellByH3 = Math.floor((usableH - (ROWS - 1) * 3) / ROWS);
      const maxCellByH4 = Math.floor((usableH - (ROWS - 1) * 4) / ROWS);
      const maxCellByW3 = Math.floor((availW - (totalCols - 1) * 3) / totalCols);
      const maxCellByW4 = Math.floor((availW - (totalCols - 1) * 4) / totalCols);

      let gap = 3;
      let cell = Math.max(6, Math.min(11, maxCellByW3, maxCellByH3));

      // Prefer 4px gap only when full-year grid has enough room to stay >= 10px without shrinking
      if (archiveCols === 1 && maxCellByW4 >= 10 && maxCellByH4 >= 10) {
        gap = 4;
        cell = Math.min(11, maxCellByW4, maxCellByH4);
      } else {
        gap = 3;
        cell = Math.max(6, Math.min(archiveCols === 1 ? 10 : 9, maxCellByW3, maxCellByH3));
      }

      const pitch = cell + gap;
      const totalGridW = totalCols * cell + (totalCols - 1) * gap + DIVIDER_EXTRA;
      const startX = Math.max(PAD_X, Math.floor((w - totalGridW) / 2));
      const gridH = ROWS * cell + (ROWS - 1) * gap;
      const topY = TOP_LABEL_H + Math.max(1, Math.floor((usableH - gridH) / 2));

      const colX = (col: number) => {
        if (col < archiveCols) return startX + col * pitch;
        return startX + col * pitch + DIVIDER_EXTRA;
      };

      const xArchiveEnd = colX(archiveCols - 1) + cell;
      const xCalStart = colX(archiveCols);
      const xCalEnd = colX(totalCols - 1) + cell;
      const dividerX = Math.round((xArchiveEnd + xCalStart) / 2);
      const x1yMid =
        archiveCols === 2
          ? colX(0) + cell + Math.floor(gap / 2)
          : dividerX;

      return { pitch, gap, cell, gridH, topY, startX, colX, x1yMid, xArchiveEnd, xCalStart, xCalEnd, dividerX };
    },
    [archiveCols, totalCols],
  );

  const daysToX = useCallback(
    (days: number, geom: ReturnType<typeof getGeometry>) => {
      if (days <= 0) return geom.xCalEnd + 2;
      if (archiveCols === 1) {
        if (days >= calMaxDays) return geom.dividerX;
        const frac = Math.max(0, Math.min(1, days / Math.max(1, calMaxDays - 1)));
        return geom.xCalEnd - frac * (geom.xCalEnd - geom.xCalStart);
      }
      if (days >= MAX_SCALE_DAYS) return geom.x1yMid;
      if (days >= calMaxDays) {
        const frac = (days - calMaxDays) / Math.max(1, MAX_SCALE_DAYS - calMaxDays);
        return geom.dividerX - frac * (geom.dividerX - geom.x1yMid);
      }
      const frac = Math.max(0, Math.min(1, days / Math.max(1, calMaxDays - 1)));
      return geom.xCalEnd - frac * (geom.xCalEnd - geom.xCalStart);
    },
    [archiveCols, calMaxDays],
  );

  const xToDays = useCallback(
    (x: number, geom: ReturnType<typeof getGeometry>) => {
      if (archiveCols === 1) {
        if (x <= geom.dividerX + 1) return MAX_SCALE_DAYS;
        if (x >= geom.xCalEnd) return 0;
        const frac = Math.max(0, Math.min(1, (geom.xCalEnd - x) / Math.max(1, geom.xCalEnd - geom.xCalStart)));
        return frac * (calMaxDays - 1);
      }
      if (x <= geom.x1yMid + 1) return MAX_SCALE_DAYS;
      if (x < geom.dividerX) {
        const frac = Math.max(0, Math.min(1, (geom.dividerX - x) / Math.max(1, geom.dividerX - geom.x1yMid)));
        return calMaxDays + frac * (MAX_SCALE_DAYS - calMaxDays);
      }
      if (x >= geom.xCalEnd) return 0;
      const frac = Math.max(0, Math.min(1, (geom.xCalEnd - x) / Math.max(1, geom.xCalEnd - geom.xCalStart)));
      return frac * (calMaxDays - 1);
    },
    [archiveCols, calMaxDays],
  );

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

  const getCellLevel = useCallback(
    (bytes: number): number => {
      const minLog = 3.0; // ~1 KB
      const logRange = Math.max(1.4, maxLogScore - minLog);
      const score = Math.log10(Math.max(bytes, 4096) + 1024);
      const norm = Math.max(0, Math.min(0.999, (score - minLog) / logRange));
      return Math.min(3, Math.floor(norm * 4));
    },
    [maxLogScore],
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

      const geom = getGeometry(w, h);
      const activeInt = Math.round(currentFloatDays);
      const cutX = daysToX(currentFloatDays, geom);
      const tok = readHeatmapTokens();

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // 1. Clean Top Axis Labels (archive label adapts smoothly as calendar spans 6m -> 1y)
      ctx.font = '500 9.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", sans-serif';
      ctx.textBaseline = "top";
      ctx.textAlign = "left";
      ctx.fillStyle = tok.axis;

      const archiveLabel = archiveCols === 1 || calWeeks >= 38 ? t.wheelPreset(MAX_SCALE_DAYS) : `${t.heat6m}+`;
      ctx.fillText(archiveLabel, geom.colX(0), 2);
      const archiveLabelRight = geom.colX(0) + ctx.measureText(archiveLabel).width;

      const shortMonths = getShortMonths(locale);
      let lastLabelRight = archiveLabelRight + 8;
      for (let i = 0; i < monthMarks.length; i++) {
        const mark = monthMarks[i];
        if (!mark) continue;
        const x = geom.colX(mark.col);
        const lbl = shortMonths[mark.month] ?? "";
        const lblW = ctx.measureText(lbl).width;
        if (x < lastLabelRight || x + lblW > geom.xCalEnd + 2) continue;
        ctx.fillText(lbl, x, 2);
        lastLabelRight = x + Math.max(lblW + 14, 34);
      }

      // Subtle dotted vertical separator between archive col(s) and daily calendar
      const divPx = geom.dividerX + 0.5;
      ctx.save();
      ctx.strokeStyle = tok.divider;
      ctx.lineWidth = 1;
      ctx.setLineDash([2, 2.5]);
      ctx.beginPath();
      ctx.moveTo(divPx, geom.topY + 1);
      ctx.lineTo(divPx, geom.topY + geom.gridH - 1);
      ctx.stroke();
      ctx.restore();

      // 2. Integer-aligned Porcelain Heatmap Tiles with crisp 0.75px inset rim
      const radius = geom.cell >= 10 ? 2.5 : 2;
      const hoverKey = hoverKeyRef.current;

      for (let col = 0; col < totalCols; col++) {
        const cx = geom.colX(col);
        for (let row = 0; row < ROWS; row++) {
          const cell = grid[col]?.[row];
          if (!cell || cell.isFuture) continue;

          const cy = geom.topY + row * geom.pitch;
          const isHovered = hoverKey === `${col}:${row}`;
          const isActive =
            cell.kind === "daily"
              ? cell.daysAgo >= activeInt
              : cell.count > 0
                ? cell.maxDay >= activeInt
                : cell.kind === "older1y"
                  ? true
                  : activeInt < MAX_SCALE_DAYS;

          let fill = isActive ? tok.emptyActive : tok.emptyInactive;
          let rim = isActive ? tok.emptyActiveRim : tok.emptyInactiveRim;

          if (cell.count > 0) {
            const level = getCellLevel(cell.bytes);
            if (isActive) {
              fill = tok.levels[level] ?? tok.emptyActive;
              rim = tok.levelRims[level] ?? tok.emptyActiveRim;
            } else {
              fill = tok.muted[level] ?? tok.emptyInactive;
              rim = tok.mutedRim;
            }
          }

          drawRoundedRect(ctx, cx, cy, geom.cell, geom.cell, radius);
          ctx.fillStyle = fill;
          ctx.fill();

          // Crisp inner rim (inset by 0.4px so edges stay razor sharp)
          drawRoundedRect(ctx, cx + 0.4, cy + 0.4, geom.cell - 0.8, geom.cell - 0.8, Math.max(1.2, radius - 0.3));
          ctx.strokeStyle = rim;
          ctx.lineWidth = 0.75;
          ctx.stroke();

          if (isHovered) {
            drawRoundedRect(ctx, cx - 0.5, cy - 0.5, geom.cell + 1, geom.cell + 1, radius + 0.5);
            ctx.strokeStyle = tok.hoverRing;
            ctx.lineWidth = 1.4;
            ctx.stroke();
          }
        }
      }

      // 3. Precision Scrubber Playhead (clean hairline + centered macOS capsule thumb — never collides with month labels)
      const nx = Math.round(cutX) + 0.5;
      const stemColor = dragRef.current.active ? tok.stemActive : tok.stem;

      // Subtle contrasting halo behind stem so it reads effortlessly over both light & dark tiles
      ctx.strokeStyle = tok.stemHalo;
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(nx, geom.topY - 2);
      ctx.lineTo(nx, geom.topY + geom.gridH + 2);
      ctx.stroke();

      // Main crisp hairline stem
      ctx.strokeStyle = stemColor;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(nx, geom.topY - 2);
      ctx.lineTo(nx, geom.topY + geom.gridH + 2);
      ctx.stroke();

      // Tactile centered capsule handle
      const pillW = dragRef.current.active ? 6 : 5;
      const pillH = 18;
      const pillX = nx - pillW / 2;
      const pillY = Math.round(geom.topY + (geom.gridH - pillH) / 2);

      ctx.save();
      ctx.shadowColor = tok.stemShadow;
      ctx.shadowBlur = 5;
      ctx.shadowOffsetY = 1;
      drawRoundedRect(ctx, pillX, pillY, pillW, pillH, pillW / 2);
      ctx.fillStyle = stemColor;
      ctx.fill();
      ctx.restore();

      // Outer hairline ring on capsule so it floats cleanly above adjacent tiles
      drawRoundedRect(ctx, pillX - 0.5, pillY - 0.5, pillW + 1, pillH + 1, (pillW + 1) / 2);
      ctx.strokeStyle = tok.surface;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.restore();
    },
    [archiveCols, calWeeks, daysToX, getCellLevel, getGeometry, grid, isDark, locale, monthMarks, t, totalCols],
  );

  const drawRef = useRef(draw);
  drawRef.current = draw;

  // Draw synchronously after gridSpec/data layout updates so live window resizing never flashes a blank frame
  useLayoutEffect(() => {
    draw(floatDaysRef.current);
  }, [draw, cutoffDays, dragging]);

  // Wait one frame after `isDark` toggles so `document.documentElement.classList` updates before canvas reads CSS vars
  useEffect(() => {
    const id = requestAnimationFrame(() => drawRef.current(floatDaysRef.current));
    return () => cancelAnimationFrame(id);
  }, [isDark]);

  // Single persistent ResizeObserver (never torn down during drag): adapts 26w -> 52w fluidly at 60fps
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
    (clientX: number, clientY: number): { x: number; cell: HeatCell | null; geom: ReturnType<typeof getGeometry> } | null => {
      const stage = stageRef.current;
      if (!stage) return null;
      const rect = stage.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const geom = getGeometry(rect.width, rect.height);

      let col = -1;
      const x0 = geom.colX(0);
      if (x >= x0 - 2 && x <= x0 + geom.cell + (archiveCols === 1 ? 2 : 1)) {
        col = 0;
      } else if (archiveCols === 2) {
        const x1 = geom.colX(1);
        if (x >= x1 - 1 && x <= x1 + geom.cell + 2) {
          col = 1;
        }
      }
      if (col < 0 && x >= geom.xCalStart - 1 && x <= geom.xCalEnd + 2) {
        col = Math.min(
          totalCols - 1,
          Math.max(archiveCols, archiveCols + Math.floor((x - geom.xCalStart) / geom.pitch)),
        );
      }

      const row = Math.floor((y - geom.topY) / geom.pitch);
      let hit: HeatCell | null = null;
      if (col >= 0 && row >= 0 && row < ROWS) {
        const c = grid[col]?.[row];
        if (c && !c.isFuture) hit = c;
      }
      return { x, cell: hit, geom };
    },
    [archiveCols, getGeometry, grid, totalCols],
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

    const nextDays = xToDays(hit.x, hit.geom);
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

    const nextDays = xToDays(hit.x, hit.geom);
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
    let target = hit ? xToDays(hit.x, hit.geom) : floatDaysRef.current;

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
        const px = daysToX(preset, hit.geom);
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
      ? HEAT_LEVEL_VARS[getCellLevel(hoveredCell.bytes)]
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
