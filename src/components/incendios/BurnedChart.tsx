import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { LegendEntry } from "@/components/charts/LegendEntry";
import { chartTheme, timeSeriesOption, type SeriesColor, type TimeSeries } from "@/components/charts/options";
import type { BurnedArea } from "@/lib/api/incendios";
import { cumulativeSeries, dayText } from "@/lib/incendios";
import { useTheme } from "@/lib/useTheme";

type Line = "current" | "mean" | "previous";

/** Each line has its own stroke, not only its colour. `array` is the same stroke, for the legend. */
const STYLE: Record<Line, { color: SeriesColor; dash: TimeSeries["dash"]; array?: string }> = {
  current: { color: 2, dash: "solid" },
  previous: { color: 1, dash: "dotted", array: "2 2" },
  mean: { color: 3, dash: "dashed", array: "6 3" },
};
const LINES: Line[] = ["current", "previous", "mean"];

const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });
const monthOf = (date: string) => monthFmt.format(new Date(`${date}T00:00:00Z`)).replace(".", "");

/** What has burned since the 1st of January, week by week. The line of this year stops at its last week. */
export default function BurnedChart({ data, label }: { data: BurnedArea; label: string }) {
  const { theme } = useTheme();
  const names: Record<Line, string> = {
    current: String(data.year),
    previous: String(data.year - 1),
    mean: `Media de 2006 a ${data.year - 1}`,
  };

  const option = useMemo(() => {
    const t = chartTheme();
    const series = cumulativeSeries(data);
    const categories = series.ends.map((end) => `Hasta el ${dayText(end)}`);
    const months = new Map(categories.map((name, i) => [name, monthOf(series.ends[i])]));
    return timeSeriesOption(
      categories,
      LINES.map((key) => ({ name: names[key], color: t.series[STYLE[key].color], dash: STYLE[key].dash, values: series[key] })),
      t,
      {
        unit: "ha",
        decimals: 0,
        zoom: false,
        smooth: false,
        fromZero: true,
        gaps: true,
        legend: false,
        // The first week that ends in every other month: on a phone, the twelve would touch each other.
        labelWhen: (i) => series.ends[i].slice(5, 7) !== series.ends[i - 1]?.slice(5, 7) && Number(series.ends[i].slice(5, 7)) % 2 === 1,
        axisLabel: (name) => months.get(name) ?? "",
      },
    );
    // `names` only depends on the data.
  }, [data, theme]);

  return (
    <>
      <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {LINES.map((key) => (
          <LegendEntry key={key} name={names[key]}>
            <line x1="0" y1="6" x2="24" y2="6" stroke={`var(--sv-chart-${STYLE[key].color})`} strokeWidth="2.5" strokeDasharray={STYLE[key].array} />
          </LegendEntry>
        ))}
      </ul>
      <EChart option={option} height={360} ariaLabel={label} />
    </>
  );
}
