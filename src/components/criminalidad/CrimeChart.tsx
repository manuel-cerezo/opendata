import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { chartTheme, timeSeriesOption } from "@/components/charts/options";
import type { KnownCrime } from "@/lib/api/criminalidad";
import { crimeSeries, type CrimePlace } from "@/lib/criminalidad";
import { useTheme } from "@/lib/useTheme";

/** The known offences per 1,000 people, in the same months of each year since 2016. From zero, not to inflate the changes. */
export default function CrimeChart({ data, place, label }: { data: KnownCrime; place: CrimePlace; label: string }) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const series = crimeSeries(data, place);
    return timeSeriesOption(
      series.map(({ year }) => String(year)),
      [{ name: place.name, color: t.series[1], values: series.map(({ rate }) => rate) }],
      t,
      { unit: "por 1.000 habitantes", decimals: 1, zoom: false, smooth: false, fromZero: true, area: true, labelWhen: (i) => series[i].year % 2 === 0 },
    );
  }, [data, place, theme]);

  return <EChart option={option} height={280} ariaLabel={label} />;
}
