import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { chartTheme, timeSeriesOption } from "@/components/charts/options";
import type { RoadDeaths } from "@/lib/api/trafico";
import { yearlyDeaths } from "@/lib/trafico";
import { useTheme } from "@/lib/useTheme";

/** The dead of each whole year on interurban roads, counted at 24 hours, since 1993. */
export default function YearsChart({ data, label }: { data: RoadDeaths; label: string }) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const years = yearlyDeaths(data);
    return timeSeriesOption(
      years.map((y) => (y.provisional ? `${y.year} (provisional)` : String(y.year))),
      [{ name: "Muertos", color: t.series.rust, values: years.map((y) => y.deaths) }],
      t,
      {
        unit: "muertos",
        decimals: 0,
        zoom: false,
        smooth: false,
        fromZero: true,
        area: true,
        labelWhen: (i) => years[i].year % 5 === 0,
        axisLabel: (category) => category.slice(0, 4),
      },
    );
  }, [data, theme]);

  return <EChart option={option} height={280} ariaLabel={label} />;
}
