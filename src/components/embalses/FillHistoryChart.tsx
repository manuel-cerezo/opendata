import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { chartTheme, timeSeriesOption } from "@/components/charts/options";
import { formatDate } from "@/lib/format";
import { useTheme } from "@/lib/useTheme";

/** Weeks shown at first when the series is longer; the slider reaches the rest. */
const TEN_YEARS = 10 * 52;

interface FillHistoryChartProps {
  /** ISO dates, oldest first. */
  dates: string[];
  /** How full, 0–100, for each date. */
  values: (number | null)[];
  ariaLabel: string;
}

/** How full some reservoirs were, week by week. */
export default function FillHistoryChart({ dates, values, ariaLabel }: FillHistoryChartProps) {
  const { theme } = useTheme();
  const zoom = dates.length > TEN_YEARS + 52;

  const option = useMemo(() => {
    const t = chartTheme();
    const year = (i: number) => dates[i]?.slice(0, 4);
    return timeSeriesOption(
      dates.map((date) => formatDate(date)),
      [{ name: "Lleno", color: t.waterLine, fill: t.water, values }],
      t,
      {
        unit: "%",
        decimals: 0,
        area: true,
        fromZero: true,
        max: 100,
        smooth: false,
        zoom,
        zoomStart: zoom ? 100 * (1 - TEN_YEARS / dates.length) : undefined,
        // One label per year, on its first week.
        labelWhen: (i) => i > 0 && year(i) !== year(i - 1),
        axisLabel: (day) => day.slice(-4),
      },
    );
  }, [dates, values, zoom, theme]);

  return <EChart option={option} height={zoom ? 300 : 260} ariaLabel={ariaLabel} />;
}
