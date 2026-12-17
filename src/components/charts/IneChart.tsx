import { useMemo } from "react";
import EChart from "./EChart";
import { chartTheme, timeSeriesOption, type TimeSeries } from "./options";
import { useTheme } from "@/lib/useTheme";
import type { IneSeries } from "@/lib/api/ine";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import type { SeriesIndicator } from "@/constants/ineIndicators";

/**
 * Aligns the indicator's series onto a shared time axis (using the longest
 * series for the category labels) and renders them as a time-series chart.
 */
export default function IneChart({
  indicator,
  data,
}: {
  indicator: SeriesIndicator;
  data: IneSeries;
}) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const bySeries = indicator.series.map(({ cod }) => data[cod] ?? []);
    const longest = bySeries.reduce((best, s) => (s.length > best.length ? s : best), []);
    const periods = longest.map(([period]) => period);

    const scale = indicator.scale ?? 1;
    const area = indicator.kind === "area";
    const series: TimeSeries[] = indicator.series.map((ref, i) => {
      const byPeriod = new Map(bySeries[i]);
      return {
        name: ref.label,
        // A lone series is drawn as the profile of a mountain range.
        color: area ? t.reliefLine : t.series[ref.color],
        fill: t.relief,
        values: periods.map((period) => {
          const value = byPeriod.get(period);
          return value == null ? null : value * scale;
        }),
      };
    });

    return timeSeriesOption(periods.map(formatEuroPeriod), series, t, {
      // Only percentages get a unit suffix; counts stay clean.
      unit: indicator.unit === "%" ? "%" : "",
      decimals: indicator.decimals,
      area,
      zoom: false,
      smooth: false,
    });
  }, [data, indicator, theme]);

  return <EChart option={option} height={260} ariaLabel={indicator.title} />;
}
