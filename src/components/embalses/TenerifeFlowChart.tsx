import { useMemo } from "react";
import type { EChartsCoreOption } from "echarts/core";
import EChart from "@/components/charts/EChart";
import { FONT, baseTooltip, chartTheme } from "@/components/charts/options";
import type { WorksTotal } from "@/lib/api/captaciones";
import { formatNumber } from "@/lib/format";
import { useTheme } from "@/lib/useTheme";

interface Props {
  galleries: WorksTotal[];
  wells: WorksTotal[];
  ariaLabel: string;
}

/** Litres per second of the galleries and the wells in each year of the inventory. The years are uneven: a value axis keeps their spacing. */
export default function TenerifeFlowChart({ galleries, wells, ariaLabel }: Props) {
  const { theme } = useTheme();

  const option = useMemo((): EChartsCoreOption => {
    const t = chartTheme();
    const years = [...new Set([...galleries, ...wells].map((d) => d.year))].sort((a, b) => a - b);
    const line = (name: string, data: WorksTotal[], color: string) => ({
      name,
      type: "line",
      data: data.map((d) => [d.year, Math.round(d.flow)]),
      symbol: "circle",
      symbolSize: 6,
      lineStyle: { color, width: 2.5 },
      itemStyle: { color },
    });
    return {
      grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
      legend: {
        top: 0,
        left: 0,
        itemWidth: 14,
        itemHeight: 8,
        itemGap: 16,
        textStyle: { color: t.text, fontFamily: FONT },
      },
      tooltip: {
        trigger: "axis",
        ...baseTooltip(t),
        formatter: (params: unknown) => {
          const items = params as { seriesName: string; value: [number, number]; color: string }[];
          const year = items[0].value[0];
          const rows = items.map(
            (p) =>
              `<span style="display:inline-block;width:10px;height:8px;background:${p.color};margin-right:6px"></span>${p.seriesName}: <strong>${formatNumber(p.value[1])} l/s</strong>`,
          );
          if (!wells.some((d) => d.year === year)) rows.push("Pozos: sin dato este año");
          return [`<strong>${year}</strong>`, ...rows].join("<br/>");
        },
      },
      xAxis: {
        type: "value",
        min: years[0],
        max: years.at(-1),
        interval: 5,
        axisLabel: { color: t.text, fontFamily: FONT, formatter: String, showMaxLabel: false },
        axisLine: { show: true, lineStyle: { color: t.axis } },
        axisTick: { show: false },
        splitLine: { show: false },
      },
      yAxis: {
        type: "value",
        min: 0,
        axisLabel: { color: t.text, fontFamily: FONT, formatter: (v: number) => formatNumber(v) },
        splitLine: { lineStyle: { color: t.split } },
      },
      series: [line("Galerías", galleries, t.waterLine), line("Pozos", wells, t.series.rust)],
    };
  }, [galleries, wells, theme]);

  return <EChart option={option} height={280} ariaLabel={ariaLabel} />;
}
