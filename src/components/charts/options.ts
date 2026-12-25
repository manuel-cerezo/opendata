import type { EChartsCoreOption } from "echarts/core";
import { resolveChartColors, resolveColor } from "@manuel-cerezo/savia/color";
import type { Count } from "@/lib/api/aggregations";

/** Colours for the lines of a chart: Savia's series `--sv-chart-1` … `--sv-chart-8`, in the order they are drawn. */
export type SeriesColor = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** A step of Savia's diverging scale, `--sv-diverging-1` (colder, less) … `--sv-diverging-5` (warmer, more). */
export type DivergingStep = 1 | 2 | 3 | 4 | 5;

export interface ChartTheme {
  text: string;
  frame: string;
  axis: string;
  split: string;
  land: string;
  tooltipBg: string;
  tooltipLine: string;
  accent: string;
  relief: string;
  reliefLine: string;
  water: string;
  waterLine: string;
  series: Record<SeriesColor, string>;
  /** «Otros»: whatever has no series of its own. */
  other: string;
  /** The stretch chosen in the zoom of a time series. */
  zoomWindow: string;
  diverging: Record<DivergingStep, string>;
}

/** `["#a", "#b"]` → `{ 1: "#a", 2: "#b" }`, numbered like the tokens. */
const numbered = <K extends number>(colors: string[]) =>
  Object.fromEntries(colors.map((color, i) => [i + 1, color])) as Record<K, string>;

/**
 * The colours of the page (Savia's tokens and index.css), for the canvas of ECharts.
 * Savia's colours are light-dark(…), which a canvas doesn't understand: resolveColor
 * and resolveChartColors give the final colour of the current theme.
 */
export function chartTheme(): ChartTheme {
  const { series, other, diverging } = resolveChartColors();
  return {
    text: resolveColor("--sv-muted"),
    frame: resolveColor("--sv-foreground"),
    axis: resolveColor("--land-line"),
    split: resolveColor("--sv-border"),
    land: resolveColor("--land"),
    tooltipBg: resolveColor("--sv-surface"),
    tooltipLine: resolveColor("--sv-border-strong"),
    accent: resolveColor("--sv-accent"),
    relief: resolveColor("--relief"),
    reliefLine: resolveColor("--relief-line"),
    water: resolveColor("--water-area"),
    waterLine: resolveColor("--water-line"),
    series: numbered<SeriesColor>(series),
    other,
    zoomWindow: resolveColor("--zoom-window"),
    diverging: numbered<DivergingStep>(diverging),
  };
}

/** Savia's type (--sv-font-sans), for the canvas. */
export const FONT = 'Geist, "Geist Fallback", ui-sans-serif, system-ui, sans-serif';

/** The tooltip of ECharts, with the look of Savia's data tooltip (sv-datatip). */
export function baseTooltip(t: ChartTheme) {
  return {
    backgroundColor: t.tooltipBg,
    borderColor: t.tooltipLine,
    borderWidth: 1,
    padding: [8, 12],
    textStyle: { color: t.frame, fontFamily: FONT, fontSize: 13 },
    extraCssText: "box-shadow: none; border-radius: var(--sv-radius-md);",
  };
}

/** Horizontal bar chart (categories sorted descending, highest on top). */
export function horizontalBarOption(
  data: Count[],
  t: ChartTheme,
  color = t.accent,
  unit = "conjuntos",
): EChartsCoreOption {
  const ordered = [...data].reverse();
  return {
    grid: { left: 8, right: 24, top: 12, bottom: 8, containLabel: true },
    tooltip: {
      trigger: "axis",
      axisPointer: { type: "shadow" },
      ...baseTooltip(t),
      // Show the full (untruncated) category name plus a formatted count.
      formatter: (params: unknown) => {
        const item = Array.isArray(params) ? params[0] : params;
        const p = item as { name?: string; value?: number; color?: string };
        const swatch = `<span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background:${p.color};margin-right:6px"></span>`;
        const value = new Intl.NumberFormat("es-ES").format(p.value ?? 0);
        return `<strong>${p.name ?? ""}</strong><br/>${swatch}${value} ${unit}`;
      },
    },
    xAxis: {
      type: "value",
      axisLabel: { color: t.text, fontFamily: FONT },
      splitLine: { lineStyle: { color: t.split } },
    },
    yAxis: {
      type: "category",
      data: ordered.map((d) => d.label),
      axisLabel: { color: t.text, fontFamily: FONT, width: 150, overflow: "truncate" },
      axisLine: { lineStyle: { color: t.axis } },
      axisTick: { show: false },
    },
    series: [
      {
        type: "bar",
        data: ordered.map((d) => d.value),
        itemStyle: { color },
        barMaxWidth: 22,
      },
    ],
  };
}

/** Vertical bar chart (e.g. formats). */
export function verticalBarOption(
  data: Count[],
  t: ChartTheme,
  color = t.relief,
): EChartsCoreOption {
  return {
    grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, ...baseTooltip(t) },
    xAxis: {
      type: "category",
      data: data.map((d) => d.label),
      axisLabel: { color: t.text, fontFamily: FONT, rotate: data.length > 6 ? 35 : 0 },
      axisLine: { lineStyle: { color: t.axis } },
      axisTick: { show: false },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: t.text, fontFamily: FONT },
      splitLine: { lineStyle: { color: t.split } },
    },
    series: [
      {
        type: "bar",
        data: data.map((d) => d.value),
        itemStyle: { color },
        barMaxWidth: 36,
      },
    ],
  };
}

/**
 * Donut chart of `data`, sorted from most to least: the first eight slices take Savia's
 * series, in order. The rest, and those below `minPercent` of the total, are merged into
 * a single "Otros" slice. The legend shows each slice's percentage, and clicking one of
 * its entries toggles the slice.
 */
export function donutOption(
  data: Count[],
  t: ChartTheme,
  minPercent = 1,
): EChartsCoreOption {
  const total = data.reduce((sum, d) => sum + d.value, 0) || 1;

  const major: { name: string; value: number; color: string }[] = [];
  let otrosValue = 0;
  for (const d of data) {
    const color = t.series[(major.length + 1) as SeriesColor];
    if (!color || (d.value / total) * 100 < minPercent) {
      otrosValue += d.value;
    } else {
      major.push({ name: d.label, value: d.value, color });
    }
  }
  if (otrosValue > 0) {
    major.push({ name: "Otros", value: otrosValue, color: t.other });
  }

  const pct = (value: number) => ((value / total) * 100).toFixed(value / total < 0.01 ? 2 : 1);
  const pctByName = new Map(major.map((m) => [m.name, pct(m.value)]));

  return {
    tooltip: { trigger: "item", ...baseTooltip(t), formatter: "{b}: {c} ({d}%)" },
    legend: {
      type: "scroll",
      orient: "vertical",
      right: 0,
      top: "center",
      textStyle: { color: t.text, fontFamily: FONT },
      pageTextStyle: { color: t.text },
      formatter: (name: string) => `${name} (${pctByName.get(name) ?? "0"} %)`,
    },
    series: [
      {
        type: "pie",
        radius: ["45%", "72%"],
        center: ["32%", "50%"],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: t.tooltipBg, borderWidth: 2 },
        label: { show: false },
        data: major.map((m) => ({
          name: m.name,
          value: m.value,
          itemStyle: { color: m.color },
        })),
      },
    ],
  };
}

export interface TimeSeries {
  name: string;
  color: string;
  /** Fill under the line, for a single series drawn as an area. */
  fill?: string;
  /** Values aligned to the shared `categories` (null = gap). */
  values: (number | null)[];
  /** The stroke of the line, so that the colour isn't the only thing that tells the series apart. */
  dash?: "solid" | "dashed" | "dotted" | number[];
}

/**
 * Multi-series time-series chart (line, or filled area when there is a single
 * series). Includes a slider zoom when there are many points.
 */
export function timeSeriesOption(
  categories: string[],
  series: TimeSeries[],
  t: ChartTheme,
  opts: {
    unit?: string;
    decimals?: number;
    area?: boolean;
    /** Let the reader zoom in on long series (on by default). */
    zoom?: boolean;
    /** Top of the y axis. */
    max?: number;
    /** Which categories get a label on the axis. */
    labelWhen?: (index: number) => boolean;
    /** Start the y axis at zero instead of fitting it to the data. */
    fromZero?: boolean;
    /** Where the zoom window starts, as a percentage of the series. */
    zoomStart?: number;
    /** Shortens a category for the axis (the tooltip keeps it whole). */
    axisLabel?: (category: string) => string;
    /** Smooth the line (off for measurements, so no values are invented). */
    smooth?: boolean;
    /** Leave the missing values blank instead of joining the line over them. */
    gaps?: boolean;
    /** The legend of the canvas (with several series, by default); off if the page draws its own. */
    legend?: boolean;
  } = {},
): EChartsCoreOption {
  const {
    unit = "",
    decimals = 1,
    area = false,
    fromZero = false,
    zoom = true,
    zoomStart = 60,
    smooth = true,
    gaps = false,
    legend = series.length > 1,
    max,
    labelWhen,
    axisLabel,
  } = opts;
  const nf = new Intl.NumberFormat("es-ES", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  const axisFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: decimals });
  const showZoom = zoom && categories.length > 16;

  return {
    grid: {
      left: 8,
      right: 16,
      top: legend ? 40 : 16,
      bottom: showZoom ? 48 : 8,
      containLabel: true,
      show: true,
      backgroundColor: t.land,
      borderColor: t.frame,
    },
    legend:
      legend
        ? {
            type: "scroll",
            top: 0,
            left: 0,
            icon: "rect",
            itemWidth: 12,
            itemHeight: 3,
            itemGap: 12,
            textStyle: { color: t.text, fontFamily: FONT },
            data: series.map((s) => s.name),
          }
        : undefined,
    tooltip: {
      trigger: "axis",
      ...baseTooltip(t),
      valueFormatter: (value: unknown) =>
        typeof value === "number" ? `${nf.format(value)}${unit ? ` ${unit}` : ""}` : "—",
    },
    dataZoom: showZoom
      ? [
          { type: "inside", start: zoomStart, end: 100 },
          {
            type: "slider",
            start: zoomStart,
            end: 100,
            height: 18,
            bottom: 8,
            borderColor: t.split,
            fillerColor: t.zoomWindow,
            handleStyle: { color: t.accent },
            textStyle: { color: t.text, fontFamily: FONT },
          },
        ]
      : undefined,
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: categories,
      axisLabel: {
        color: t.text,
        fontFamily: FONT,
        ...(labelWhen ? { interval: labelWhen } : {}),
        ...(axisLabel ? { formatter: axisLabel, hideOverlap: true } : {}),
      },
      axisLine: { lineStyle: { color: t.axis } },
    },
    yAxis: {
      type: "value",
      scale: !fromZero,
      max,
      // Over the filled area, which would hide the grid lines.
      z: 3,
      axisLabel: {
        color: t.text,
        fontFamily: FONT,
        formatter: (v: number) => axisFmt.format(v),
      },
      splitLine: { lineStyle: { color: t.split } },
    },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      smooth,
      showSymbol: false,
      connectNulls: !gaps,
      data: s.values,
      lineStyle: { color: s.color, width: 2, type: s.dash ?? "solid" },
      itemStyle: { color: s.color },
      ...(area && series.length === 1
        ? { areaStyle: { color: s.fill ?? s.color, opacity: s.fill ? 0.9 : 0.12 } }
        : {}),
    })),
  };
}

/** Area line chart for time series (e.g. datasets per year). */
export function areaLineOption(
  data: Count[],
  t: ChartTheme,
  color = t.accent,
): EChartsCoreOption {
  return {
    grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true },
    tooltip: { trigger: "axis", ...baseTooltip(t) },
    xAxis: {
      type: "category",
      boundaryGap: false,
      data: data.map((d) => d.label),
      axisLabel: { color: t.text, fontFamily: FONT },
      axisLine: { lineStyle: { color: t.axis } },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: t.text, fontFamily: FONT },
      splitLine: { lineStyle: { color: t.split } },
    },
    series: [
      {
        type: "line",
        smooth: true,
        symbolSize: 6,
        data: data.map((d) => d.value),
        lineStyle: { color, width: 2.5 },
        itemStyle: { color },
        areaStyle: { color, opacity: 0.12 },
      },
    ],
  };
}
