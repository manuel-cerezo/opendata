import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { LegendEntry } from "@/components/charts/LegendEntry";
import { chartTheme, timeSeriesOption, type SeriesColor, type TimeSeries } from "@/components/charts/options";
import { TECHNOLOGIES, type Technology } from "@/constants/broadband";
import type { BroadbandMonth } from "@/lib/bandaAncha";
import { periodText } from "@/lib/pagesSeo";
import { useTheme } from "@/lib/useTheme";

/** Each technology has its own stroke, not only its colour. `array` is the same stroke, for the legend. */
const STYLE: Record<Technology, { color: SeriesColor; dash: TimeSeries["dash"]; array?: string }> = {
  fibre: { color: 1, dash: "solid" },
  adsl: { color: 2, dash: "dashed", array: "6 3" },
  cable: { color: 3, dash: "dotted", array: "2 2" },
  other: { color: 4, dash: [10, 3, 2, 3], array: "10 3 2 3" },
};

/** The lines of each technology in Spain, month by month, in millions. From zero, so that their sizes compare. */
export default function BroadbandChart({ months, label }: { months: BroadbandMonth[]; label: string }) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const names = months.map(({ month }) => periodText(month));
    return timeSeriesOption(
      names,
      TECHNOLOGIES.map(({ key, name }) => ({
        name,
        color: t.series[STYLE[key].color],
        dash: STYLE[key].dash,
        values: months.map((m) => (m[key] == null ? null : m[key] / 1e6)),
      })),
      t,
      {
        unit: "millones",
        decimals: 2,
        zoom: false,
        smooth: false,
        fromZero: true,
        // The months without lines in the source stay blank.
        gaps: true,
        legend: false,
        // One January in four: on a phone the rest would touch each other.
        labelWhen: (i) => months[i].month.endsWith("-01") && Number(months[i].month.slice(0, 4)) % 4 === 0,
        // «enero de 2020» → «2020».
        axisLabel: (name) => name.slice(-4),
      },
    );
  }, [months, theme]);

  return (
    <>
      <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
        {TECHNOLOGIES.map(({ key, name }) => (
          <LegendEntry key={key} name={name}>
            <line x1="0" y1="6" x2="24" y2="6" stroke={`var(--sv-chart-${STYLE[key].color})`} strokeWidth="2.5" strokeDasharray={STYLE[key].array} />
          </LegendEntry>
        ))}
      </ul>
      <EChart option={option} height={360} ariaLabel={label} />
    </>
  );
}
