import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { LegendEntry } from "@/components/charts/LegendEntry";
import { chartTheme, timeSeriesOption, type SeriesColor, type TimeSeries } from "@/components/charts/options";
import { OIL_GRADES, type OilGrade } from "@/constants/oliveOil";
import { weekText, type OilWeek } from "@/lib/aceite";
import { useTheme } from "@/lib/useTheme";

/** Each grade has its own stroke, not only its colour. `array` is the same stroke, for the legend. */
const STYLE: Record<OilGrade, { color: SeriesColor; dash: TimeSeries["dash"]; array?: string }> = {
  extra: { color: 1, dash: "solid" },
  virgin: { color: 2, dash: "dashed", array: "6 3" },
  lampante: { color: 3, dash: "dotted", array: "2 2" },
};

const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });
const monthOf = (week: string) => monthFmt.format(new Date(`${week}T00:00:00Z`)).replace(".", "");

/**
 * What the axis says under each week: the years or, in a single year, the months. Every week has its
 * text, shown or not: ECharts measures a few of them to know how much room the axis needs.
 */
function axisLabels(weeks: OilWeek[]): { text: string; shown: boolean }[] {
  const byMonth = weeks.length <= 60;
  // In a long series, one in five: on a phone the rest would touch each other.
  const every = weeks.length > 520 ? 5 : 1;
  return weeks.map(({ week }, i) => {
    const before = weeks[i - 1]?.week ?? "";
    const year = week.slice(0, 4);
    const newYear = year !== before.slice(0, 4);
    if (!byMonth) return { text: year, shown: newYear && i > 0 && Number(year) % every === 0 };
    const shown = week.slice(0, 7) !== before.slice(0, 7);
    return { text: newYear || !shown ? `${monthOf(week)}\n${year}` : monthOf(week), shown };
  });
}

/** The national average of each grade, week by week. From zero, so that the changes keep their real size. */
export default function OilChart({ weeks, label }: { weeks: OilWeek[]; label: string }) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const names = weeks.map((w) => `Semana ${weekText(w.week)}`);
    const labels = axisLabels(weeks);
    const labelOf = new Map(names.map((name, i) => [name, labels[i].text]));
    return timeSeriesOption(
      names,
      OIL_GRADES.map(({ key, name }) => ({
        name,
        color: t.series[STYLE[key].color],
        dash: STYLE[key].dash,
        values: weeks.map((w) => (w[key] == null ? null : w[key] / 100)),
      })),
      t,
      {
        unit: "€/kg",
        decimals: 2,
        zoom: false,
        smooth: false,
        fromZero: true,
        // The weeks without a price stay blank.
        gaps: true,
        legend: false,
        labelWhen: (i) => labels[i].shown,
        axisLabel: (name) => labelOf.get(name) ?? "",
      },
    );
  }, [weeks, theme]);

  return (
    <>
      <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {OIL_GRADES.map(({ key, name }) => (
          <LegendEntry key={key} name={name}>
            <line x1="0" y1="6" x2="24" y2="6" stroke={`var(--sv-chart-${STYLE[key].color})`} strokeWidth="2.5" strokeDasharray={STYLE[key].array} />
          </LegendEntry>
        ))}
      </ul>
      <EChart option={option} height={360} ariaLabel={label} />
    </>
  );
}
