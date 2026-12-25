import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { chartTheme, timeSeriesOption } from "@/components/charts/options";
import type { PadronSeries } from "@/lib/api/padron";
import { useTheme } from "@/lib/useTheme";

interface Props {
  years: number[];
  population: PadronSeries;
  label: string;
}

/** The people of a place each year since 1996, from zero so that a small change doesn't look like a big one. */
export default function PadronChart({ years, population, label }: Props) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const value = new Map(years.map((year, i) => [year, population[i]]));
    // Every year has its place on the axis, also 1997, without revision: the line goes over it.
    const axis = Array.from({ length: years.at(-1)! - years[0] + 1 }, (_, i) => years[0] + i);
    return timeSeriesOption(
      axis.map(String),
      [{ name: "Habitantes", color: t.series[1], values: axis.map((year) => value.get(year) ?? null) }],
      t,
      { decimals: 0, area: true, zoom: false, smooth: false, fromZero: true, labelWhen: (i) => axis[i] % 5 === 0 },
    );
  }, [years, population, theme]);

  return <EChart option={option} height={300} ariaLabel={label} />;
}
