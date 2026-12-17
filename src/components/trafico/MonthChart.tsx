import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { FONT, baseTooltip, chartTheme } from "@/components/charts/options";
import type { RoadDeaths } from "@/lib/api/trafico";
import { SHORT_MONTHS, formatCount, lastMonth, monthName } from "@/lib/trafico";
import { useTheme } from "@/lib/useTheme";

/** The dead of each month this year, in bars next to those of the year before. */
export default function MonthChart({ data, label }: { data: RoadDeaths; label: string }) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const { year } = data;
    const { month, complete } = lastMonth(data);
    const current = data.months[year] ?? [];
    const previous = data.months[year - 1] ?? [];
    const bar = (name: string, values: (number | undefined)[], color: string) => ({
      name,
      type: "bar",
      data: SHORT_MONTHS.map((_, i) => values[i] ?? null),
      itemStyle: { color },
      barGap: "10%",
      barMaxWidth: 22,
    });
    return {
      grid: { left: 8, right: 16, top: 40, bottom: 8, containLabel: true },
      legend: {
        top: 0,
        left: 0,
        icon: "rect",
        itemWidth: 12,
        itemHeight: 12,
        textStyle: { color: t.text, fontFamily: FONT },
      },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        ...baseTooltip(t),
        formatter: (params: unknown) => {
          const items = params as { seriesName: string; value: number | null; color: string; dataIndex: number }[];
          const i = items[0]?.dataIndex ?? 0;
          const name = monthName(i);
          const title = i === month && !complete ? `${name} (hasta el día ${Number(data.until.slice(8))})` : name;
          const lines = items
            .filter((item) => item.value != null)
            .map(
              (item) =>
                `<span style="display:inline-block;width:8px;height:8px;background:${item.color};margin-right:6px"></span>` +
                `${item.seriesName}: ${formatCount(item.value!)}`,
            );
          return `<strong>${title.charAt(0).toUpperCase()}${title.slice(1)}</strong><br/>${lines.join("<br/>")}`;
        },
      },
      xAxis: {
        type: "category",
        data: SHORT_MONTHS,
        axisLabel: { color: t.text, fontFamily: FONT },
        axisLine: { lineStyle: { color: t.axis } },
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        axisLabel: { color: t.text, fontFamily: FONT },
        splitLine: { lineStyle: { color: t.split } },
      },
      series: [bar(String(year - 1), previous, t.text), bar(String(year), current, t.series.rust)],
    };
  }, [data, theme]);

  return <EChart option={option} height={300} ariaLabel={label} />;
}
