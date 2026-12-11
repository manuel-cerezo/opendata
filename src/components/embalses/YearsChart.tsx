import { useMemo } from "react";
import type { EChartsCoreOption } from "echarts/core";
import EChart from "@/components/charts/EChart";
import { FONT, baseTooltip, chartTheme } from "@/components/charts/options";
import { byYear, meanOfYears } from "@/lib/embalses";
import { useTheme } from "@/lib/useTheme";

const dayFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });

/** A day in each of the 53 weeks of a year without 29 February. */
const WEEK_DAYS = Array.from({ length: 53 }, (_, week) => new Date(Date.UTC(2025, 0, 1 + week * 7)));
const WEEKS = WEEK_DAYS.map((day) => dayFmt.format(day));
const MONTHS = WEEK_DAYS.map((day) => monthFmt.format(day).replace(".", ""));
const startsMonth = (week: number) => week === 0 || WEEK_DAYS[week].getUTCMonth() !== WEEK_DAYS[week - 1].getUTCMonth();

const OTHERS = "Otros años";
const percentFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

interface YearsChartProps {
  /** ISO dates, oldest first. */
  dates: string[];
  /** How full, 0–100, for each date. */
  values: (number | null)[];
  ariaLabel: string;
  /** Earlier year to pick out: the one this week is compared with (see weekRecord). */
  highlight?: number | null;
}

/** Each year from January to December, one on top of another, this year on top. */
export default function YearsChart({ dates, values, ariaLabel, highlight }: YearsChartProps) {
  const { theme } = useTheme();

  const option = useMemo((): EChartsCoreOption => {
    const t = chartTheme();
    const years = byYear(dates, values);
    const current = Number(dates.at(-1)!.slice(0, 4));
    const past = [...years.keys()].filter((y) => y < current);
    const lastTen = past.slice(-10);
    const meanName = `Media ${lastTen[0]}–${lastTen.at(-1)}`;
    // Last year has its own line already.
    const picked = highlight && highlight < current - 1 && years.has(highlight) ? highlight : null;

    const line = (name: string, data: (number | null)[], color: string, width: number, z: number, extra = {}) => ({
      name,
      type: "line",
      data,
      z,
      smooth: false,
      showSymbol: false,
      connectNulls: true,
      lineStyle: { color, width },
      itemStyle: { color },
      emphasis: { disabled: true },
      ...extra,
    });

    const series = [
      ...past
        .filter((y) => y !== current - 1 && y !== picked)
        .map((y) => line(OTHERS, years.get(y)!, t.axis, 1, 1, { silent: true, symbol: "none" })),
      line(meanName, meanOfYears(lastTen.map((y) => years.get(y)!)), t.frame, 1.5, 2, {
        lineStyle: { color: t.frame, width: 1.5, type: "dashed" },
      }),
      ...(picked ? [line(String(picked), years.get(picked)!, t.series.rust, 2, 3)] : []),
      ...(years.has(current - 1) ? [line(String(current - 1), years.get(current - 1)!, t.series.ochre, 2, 3)] : []),
      line(String(current), years.get(current)!, t.waterLine, 3, 4),
    ];

    const option = {
      grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true, show: true, backgroundColor: t.land, borderColor: t.frame },
      legend: {
        top: 0,
        left: 0,
        icon: "rect",
        itemWidth: 12,
        itemHeight: 3,
        itemGap: 12,
        textStyle: { color: t.text, fontFamily: FONT },
        data: [String(current), String(picked), String(current - 1), meanName, OTHERS].filter((name) => series.some((s) => s.name === name)),
      },
      tooltip: {
        trigger: "axis",
        ...baseTooltip(t),
        formatter: (params: unknown) => {
          const items = (params as { seriesName: string; value: number | null; color: string; axisValue: string }[])
            .filter((p) => p.seriesName !== OTHERS && p.value !== null && p.value !== undefined)
            .reverse();
          if (items.length === 0) return "";
          const rows = items.map(
            (p) =>
              `<span style="display:inline-block;width:10px;height:3px;background:${p.color};margin:0 6px 3px 0"></span>${p.seriesName}: <strong>${percentFmt.format(p.value!)} %</strong>`,
          );
          return [`Semana del ${items[0].axisValue}`, ...rows].join("<br/>");
        },
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: WEEKS,
        axisLabel: {
          color: t.text,
          fontFamily: FONT,
          interval: (i: number) => startsMonth(i),
          formatter: (_: string, i: number) => MONTHS[i],
          hideOverlap: true,
        },
        axisLine: { lineStyle: { color: t.axis } },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 100,
        axisLabel: { color: t.text, fontFamily: FONT, formatter: (v: number) => `${v} %` },
        splitLine: { lineStyle: { color: t.split } },
      },
      series,
    };
    // On a phone the legend takes two lines: lower the plot.
    return { baseOption: option, media: [{ query: { maxWidth: 480 }, option: { grid: { top: 64 } } }] };
  }, [dates, values, highlight, theme]);

  return <EChart option={option} height={320} ariaLabel={ariaLabel} />;
}
