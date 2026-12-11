import { useMemo } from "react";
import type { EChartsCoreOption } from "echarts/core";
import EChart from "@/components/charts/EChart";
import { FONT, baseTooltip, chartTheme } from "@/components/charts/options";
import type { HydroPower } from "@/lib/api/hidraulica";
import { formatVolume } from "@/lib/embalses";
import { useTheme } from "@/lib/useTheme";

const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });
const longFmt = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });

interface HydroChartProps {
  months: HydroPower["months"];
  years: number;
}

/** Hydro electricity of each month as bars, with the normal as a dashed line. */
export default function HydroChart({ months, years }: HydroChartProps) {
  const { theme } = useTheme();

  const option = useMemo((): EChartsCoreOption => {
    const t = chartTheme();
    const dates = months.map((m) => new Date(`${m.month}-01T00:00:00Z`));
    const produced = "Producida";
    const normal = `Lo normal (media de ${years} años)`;
    return {
      grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true, show: true, backgroundColor: t.land, borderColor: t.frame },
      legend: {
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
          const items = params as { dataIndex: number; seriesName: string; value: number | null; color: string }[];
          const rows = items
            .filter((p) => p.value !== null)
            .map(
              (p) =>
                `<span style="display:inline-block;width:10px;height:8px;background:${p.color};margin-right:6px"></span>${p.seriesName}: <strong>${formatVolume(p.value!)} GWh</strong>`,
            );
          return [longFmt.format(dates[items[0].dataIndex]), ...rows].join("<br/>");
        },
      },
      xAxis: {
        type: "category",
        data: dates.map((d) => monthFmt.format(d).replace(".", "")),
        axisLabel: { color: t.text, fontFamily: FONT, hideOverlap: true },
        axisLine: { lineStyle: { color: t.axis } },
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: t.text, fontFamily: FONT, formatter: (v: number) => formatVolume(v) },
        splitLine: { lineStyle: { color: t.split } },
      },
      series: [
        {
          name: produced,
          type: "bar",
          data: months.map((m) => m.energy),
          itemStyle: { color: t.water },
          barMaxWidth: 36,
        },
        {
          name: normal,
          type: "line",
          data: months.map((m) => m.normal),
          smooth: false,
          symbol: "circle",
          symbolSize: 5,
          lineStyle: { color: t.frame, width: 1.5, type: "dashed" },
          itemStyle: { color: t.frame },
          z: 3,
        },
      ],
    };
  }, [months, years, theme]);

  return (
    <EChart
      option={option}
      height={300}
      ariaLabel="Electricidad producida por las centrales hidráulicas cada mes del último año, frente a lo normal"
    />
  );
}
