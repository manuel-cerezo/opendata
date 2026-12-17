import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { chartTheme, timeSeriesOption } from "@/components/charts/options";
import type { ElectricityWeek } from "@/lib/api/electricidad";
import { formatVolume } from "@/lib/embalses";
import { useTheme } from "@/lib/useTheme";

const dayFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });
const yearMonthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", year: "2-digit", timeZone: "UTC" });

interface YearChartProps {
  weeks: ElectricityWeek[];
  what: "renewable" | "demand";
  label: string;
}

/** The share of renewables or the demand of each week, next to the same week a year earlier. */
export default function YearChart({ weeks, what, label }: YearChartProps) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const dates = weeks.map((w) => new Date(`${w.start}T00:00:00Z`));
    const categories = dates.map((d) => `Semana del ${dayFmt.format(d)}`);
    const month = new Map(
      categories.map((category, i) => [category, (i === 0 || dates[i].getUTCMonth() === 0 ? yearMonthFmt : monthFmt).format(dates[i])]),
    );
    const option = timeSeriesOption(
      categories,
      [
        { name: "Este año", color: what === "renewable" ? t.series.blue : t.series.ink, values: weeks.map((w) => w[what]) },
        { name: "Un año antes", color: t.text, values: weeks.map((w) => w.lastYear?.[what] ?? null) },
      ],
      t,
      {
        unit: what === "renewable" ? "%" : "GWh",
        decimals: 0,
        zoom: false,
        smooth: false,
        fromZero: what === "renewable",
        max: what === "renewable" ? 100 : undefined,
        labelWhen: (i) => i === 0 || dates[i].getUTCMonth() !== dates[i - 1].getUTCMonth(),
        axisLabel: (category) => month.get(category) ?? category,
      },
    );
    // The year before, dashed and thinner: it's the reference.
    const [now, before] = option.series as Record<string, unknown>[];
    // «6.000», with the separator that es-ES leaves out of four digits.
    const yAxis = option.yAxis as { axisLabel: Record<string, unknown> };
    return {
      ...option,
      yAxis: { ...yAxis, axisLabel: { ...yAxis.axisLabel, formatter: (v: number) => formatVolume(v) } },
      series: [now, { ...before, lineStyle: { color: t.text, width: 1.5, type: "dashed" } }],
    };
  }, [weeks, what, theme]);

  return <EChart option={option} height={260} ariaLabel={label} />;
}
