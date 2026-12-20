import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { FONT, baseTooltip, chartTheme } from "@/components/charts/options";
import type { GroundwaterMonth } from "@/lib/api/subterraneas";
import { LEVELS, formatMonth } from "@/lib/groundwater";
import { useTheme } from "@/lib/useTheme";

const percent = (part: number, whole: number) => (whole ? Math.round((100 * part) / whole) : 0);

/** Share of the piezometers with data in each level, month by month. */
export default function GroundwaterChart({ history, ariaLabel }: { history: GroundwaterMonth[]; ariaLabel: string }) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const colors = [t.diverging[5], t.water, t.waterLine];
    const measured = history.map(([, low, normal, high]) => low + normal + high);
    return {
      grid: { left: 8, right: 8, top: 12, bottom: 8, containLabel: true },
      tooltip: {
        trigger: "axis",
        axisPointer: { type: "shadow" },
        ...baseTooltip(t),
        formatter: (params: unknown) => {
          const i = (Array.isArray(params) ? params[0] : params).dataIndex as number;
          const [month, low, normal, high, none] = history[i];
          const rows = LEVELS.map((level, j) => {
            const count = [low, normal, high][j];
            const swatch = `<span style="display:inline-block;width:8px;height:8px;background:${colors[j]};margin-right:6px"></span>`;
            return `${swatch}${level.label}: ${count} (${percent(count, measured[i])} %)`;
          });
          const missing = none ? `<br/>${none} sin dato` : "";
          return `<strong>${formatMonth(month)}</strong><br/>${rows.join("<br/>")}${missing}`;
        },
      },
      xAxis: {
        type: "category",
        data: history.map(([month]) => month),
        axisLabel: {
          color: t.text,
          fontFamily: FONT,
          // One label per year, in January.
          interval: (i: number) => history[i][0].endsWith("-01"),
          formatter: (month: string) => month.slice(0, 4),
        },
        axisLine: { lineStyle: { color: t.axis } },
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        max: 100,
        interval: 25,
        axisLabel: { color: t.text, fontFamily: FONT, formatter: "{value} %" },
        splitLine: { lineStyle: { color: t.split } },
      },
      series: LEVELS.map((level, j) => ({
        name: level.label,
        type: "bar",
        stack: "levels",
        barCategoryGap: "12%",
        itemStyle: { color: colors[j] },
        data: history.map((row, i) => percent(row[j + 1] as number, measured[i])),
      })),
    };
  }, [history, theme]);

  return <EChart option={option} height={240} ariaLabel={ariaLabel} />;
}
