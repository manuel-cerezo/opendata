import { useMemo } from "react";
import type { EChartsCoreOption } from "echarts/core";
import EChart from "@/components/charts/EChart";
import { resolveColor } from "@manuel-cerezo/savia/color";
import { FONT, baseTooltip, chartTheme } from "@/components/charts/options";
import type { ElectricityWeek } from "@/lib/api/electricidad";
import { SOURCES } from "@/lib/electricidad";
import { formatVolume } from "@/lib/embalses";
import { weekText } from "@/lib/hidraulica";
import { useTheme } from "@/lib/useTheme";

const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });
const yearMonthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", year: "2-digit", timeZone: "UTC" });

/** The value of a colour of index.css («var(--source-wind)»), for the canvas. */
function resolve(color: string): string {
  const name = color.match(/^var\((--[\w-]+)\)$/)?.[1];
  return name ? resolveColor(name) : color;
}

/** The electricity of each source every week, stacked: the renewables at the bottom. */
export default function MixChart({ weeks }: { weeks: ElectricityWeek[] }) {
  const { theme } = useTheme();

  const option = useMemo((): EChartsCoreOption => {
    const t = chartTheme();
    const dates = weeks.map((w) => new Date(`${w.start}T00:00:00Z`));
    // A label on the first week of each month, with the year in January.
    const labels = dates.map((d, i) =>
      i === 0 || d.getUTCMonth() !== dates[i - 1].getUTCMonth()
        ? (i === 0 || d.getUTCMonth() === 0 ? yearMonthFmt : monthFmt).format(d).replace(".", "")
        : "",
    );
    return {
      grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true, show: true, backgroundColor: t.land, borderColor: t.frame },
      legend: {
        // One line: on a phone it scrolls instead of covering the chart.
        type: "scroll",
        top: 0,
        left: 0,
        itemWidth: 12,
        itemHeight: 8,
        itemGap: 12,
        textStyle: { color: t.text, fontFamily: FONT },
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        ...baseTooltip(t),
        formatter: (params: unknown) => {
          const items = params as { dataIndex: number; seriesName: string; value: number; color: string }[];
          const week = weeks[items[0].dataIndex];
          const rows = [...items]
            .reverse()
            .map(
              (p) =>
                `<span style="display:inline-block;width:10px;height:8px;background:${p.color};margin-right:6px"></span>${p.seriesName}: <strong>${formatVolume(p.value)} GWh</strong>`,
            );
          return [
            `Semana ${weekText(week.start, week.end)}`,
            ...rows,
            `Total: <strong>${formatVolume(week.total)} GWh</strong>, ${Math.round(week.renewable)} % renovable`,
          ].join("<br/>");
        },
      },
      xAxis: {
        type: "category",
        data: labels,
        axisLabel: { color: t.text, fontFamily: FONT, interval: (i: number) => labels[i] !== "", hideOverlap: true },
        axisLine: { lineStyle: { color: t.axis } },
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: t.text, fontFamily: FONT, formatter: (v: number) => formatVolume(v) },
        splitLine: { lineStyle: { color: t.split } },
      },
      series: SOURCES.map((s) => ({
        name: s.label,
        type: "bar",
        stack: "mix",
        data: weeks.map((w) => w.mix[s.key]),
        itemStyle: { color: resolve(s.color) },
        barCategoryGap: "15%",
      })),
    };
  }, [weeks, theme]);

  return (
    <EChart
      option={option}
      height={360}
      ariaLabel="Electricidad producida en España cada semana del último año, fuente a fuente"
    />
  );
}
