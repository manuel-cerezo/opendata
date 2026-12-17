import { useMemo } from "react";
import EChart from "./EChart";
import { chartTheme, timeSeriesOption } from "./options";
import { useTheme } from "@/lib/useTheme";
import type { FuelHistory } from "@/lib/api/carburantes";
import { FUELS } from "@/lib/carburantes";

const dayFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });
const yearMonthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", year: "2-digit", timeZone: "UTC" });

/** The average price of each fuel every day, in Spain or in a province (by its INE code). */
export default function FuelChart({ history, code, label }: { history: FuelHistory; code?: string; label: string }) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const series = code ? history.provinces[code] : history.spain;
    const dates = history.dates.map((date) => new Date(`${date}T00:00:00Z`));
    const categories = dates.map((date) => dayFmt.format(date));
    // «ene», «feb»…, with the year only on the first label and in January.
    const month = new Map(
      categories.map((category, i) => [
        category,
        (i === 0 || dates[i].getUTCMonth() === 0 ? yearMonthFmt : monthFmt).format(dates[i]),
      ]),
    );
    return timeSeriesOption(
      categories,
      [
        { name: FUELS.g95.label, color: t.series.rust, values: series?.g95 ?? [] },
        { name: FUELS.goa.label, color: t.series.ink, values: series?.goa ?? [] },
      ],
      t,
      {
        unit: "€/l",
        decimals: 3,
        zoom: false,
        smooth: false,
        // One label a month, on its first day.
        labelWhen: (i) => i === 0 || dates[i].getUTCDate() === 1,
        axisLabel: (category) => month.get(category) ?? category,
      },
    );
  }, [history, code, theme]);

  return <EChart option={option} height={280} ariaLabel={label} />;
}
