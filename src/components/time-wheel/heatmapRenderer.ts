import { formatCompactDay, getShortMonths, type Locale, type Messages } from "../../i18n";

export interface WheelPip {
  days: number;
  size: number;
  isReview: boolean;
}

export interface HeatCell {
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

export interface GridSpec {
  archiveCols: 1 | 2;
  calWeeks: number;
}

export interface HeatmapGridData {
  grid: HeatCell[][];
  maxLogScore: number;
  monthMarks: { col: number; month: number }[];
  calMaxDays: number;
}

export interface HeatmapGeometry {
  pitch: number;
  gap: number;
  cell: number;
  gridH: number;
  topY: number;
  startX: number;
  colX: (col: number) => number;
  x1yMid: number;
  xArchiveEnd: number;
  xCalStart: number;
  xCalEnd: number;
  dividerX: number;
}

export interface HeatmapThemeTokens {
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

export const DEFAULT_CAL_WEEKS = 26; // ~6 months at compact 400px width
export const MAX_CAL_WEEKS = 52; // full 1-year daily calendar when wide
export const ROWS = 7;
export const MAX_SCALE_DAYS = 365;
export const PRESETS = [0, 14, 30, 90, 180, 365] as const;

const PAD_X = 2;
const DIVIDER_EXTRA = 8; // extra breathing room between archive block and daily calendar
const TOP_LABEL_H = 18;
const BOTTOM_PAD = 6;

export const HEAT_LEVEL_VARS = [
  "var(--heat-l1)",
  "var(--heat-l2)",
  "var(--heat-l3)",
  "var(--heat-l4)",
] as const;

export const HEAT_LEGEND_VARS = [
  { bg: "var(--heat-empty)", rim: "var(--heat-empty-rim)" },
  { bg: "var(--heat-l1)", rim: "var(--heat-l1-rim)" },
  { bg: "var(--heat-l2)", rim: "var(--heat-l2-rim)" },
  { bg: "var(--heat-l3)", rim: "var(--heat-l3-rim)" },
  { bg: "var(--heat-l4)", rim: "var(--heat-l4-rim)" },
] as const;

export function computeGridSpec(w: number, h: number): GridSpec {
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

export function buildHeatmapGrid(
  pips: WheelPip[],
  locale: Locale,
  archiveCols: 1 | 2,
  calWeeks: number,
): HeatmapGridData {
  const totalCols = archiveCols + calWeeks;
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
}

export function computeHeatmapGeometry(
  w: number,
  h: number,
  archiveCols: 1 | 2,
  totalCols: number,
): HeatmapGeometry {
  const usableH = Math.max(1, h - TOP_LABEL_H - BOTTOM_PAD);
  const availW = Math.max(1, w - PAD_X * 2 - DIVIDER_EXTRA);

  const maxCellByH3 = Math.floor((usableH - (ROWS - 1) * 3) / ROWS);
  const maxCellByH4 = Math.floor((usableH - (ROWS - 1) * 4) / ROWS);
  const maxCellByW3 = Math.floor((availW - (totalCols - 1) * 3) / totalCols);
  const maxCellByW4 = Math.floor((availW - (totalCols - 1) * 4) / totalCols);

  let gap = 3;
  let cell = Math.max(6, Math.min(11, maxCellByW3, maxCellByH3));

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
}

export function daysToX(
  days: number,
  geom: HeatmapGeometry,
  archiveCols: 1 | 2,
  calMaxDays: number,
): number {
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
}

export function xToDays(
  x: number,
  geom: HeatmapGeometry,
  archiveCols: 1 | 2,
  calMaxDays: number,
): number {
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
}

export function getCellLevel(bytes: number, maxLogScore: number): number {
  const minLog = 3.0; // ~1 KB
  const logRange = Math.max(1.4, maxLogScore - minLog);
  const score = Math.log10(Math.max(bytes, 4096) + 1024);
  const norm = Math.max(0, Math.min(0.999, (score - minLog) / logRange));
  return Math.min(3, Math.floor(norm * 4));
}

export function hitTestHeatmapCell(
  x: number,
  y: number,
  geom: HeatmapGeometry,
  grid: HeatCell[][],
  archiveCols: 1 | 2,
  totalCols: number,
): HeatCell | null {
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
  if (col >= 0 && row >= 0 && row < ROWS) {
    const c = grid[col]?.[row];
    if (c && !c.isFuture) return c;
  }
  return null;
}

export function readHeatmapTokens(): HeatmapThemeTokens {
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

export interface DrawHeatmapParams {
  w: number;
  h: number;
  dpr: number;
  currentFloatDays: number;
  archiveCols: 1 | 2;
  calWeeks: number;
  totalCols: number;
  calMaxDays: number;
  maxLogScore: number;
  grid: HeatCell[][];
  monthMarks: { col: number; month: number }[];
  hoverKey: string;
  dragActive: boolean;
  locale: Locale;
  t: Messages;
}

export function drawHeatmapCanvas(
  ctx: CanvasRenderingContext2D,
  params: DrawHeatmapParams,
): void {
  const {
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
    hoverKey,
    dragActive,
    locale,
    t,
  } = params;

  const geom = computeHeatmapGeometry(w, h, archiveCols, totalCols);
  const activeInt = Math.round(currentFloatDays);
  const cutX = daysToX(currentFloatDays, geom, archiveCols, calMaxDays);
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
        const level = getCellLevel(cell.bytes, maxLogScore);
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

  // 3. Precision Scrubber Playhead (clean hairline + centered macOS capsule thumb)
  const nx = Math.round(cutX) + 0.5;
  const stemColor = dragActive ? tok.stemActive : tok.stem;

  ctx.strokeStyle = tok.stemHalo;
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(nx, geom.topY - 2);
  ctx.lineTo(nx, geom.topY + geom.gridH + 2);
  ctx.stroke();

  ctx.strokeStyle = stemColor;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(nx, geom.topY - 2);
  ctx.lineTo(nx, geom.topY + geom.gridH + 2);
  ctx.stroke();

  const pillW = dragActive ? 6 : 5;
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

  drawRoundedRect(ctx, pillX - 0.5, pillY - 0.5, pillW + 1, pillH + 1, (pillW + 1) / 2);
  ctx.strokeStyle = tok.surface;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.restore();
}
