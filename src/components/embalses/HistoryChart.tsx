import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { chartTheme, timeSeriesOption } from "@/components/charts/options";
import type { WaterPoint } from "@/lib/api/embalses";
import { useTheme } from "@/lib/useTheme";

const dayFmt = new Intl.DateTimeFormat("es-ES", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

/** Weeks to show at first; the zoom slider reaches the rest. */
const FIVE_YEARS = 5 * 52;

export default function HistoryChart({ name, points }: { name: string; points: WaterPoint[] }) {
  const { theme } = useTheme();
  const dark = theme === "dark";

  const option = useMemo(
    () =>
      timeSeriesOption(
        points.map((p) => dayFmt.format(new Date(p.date))),
        [{ name: "Agua", color: dark ? "#4da3d4" : "#086593", values: points.map((p) => p.water) }],
        chartTheme(dark),
        {
          unit: "hm³",
          decimals: 0,
          area: true,
          fromZero: true,
          smooth: false,
          // "8 dic 2026" -> "dic 2026"
          axisLabel: (day) => day.slice(day.indexOf(" ") + 1),
          zoomStart: Math.max(0, 100 * (1 - FIVE_YEARS / points.length)),
        },
      ),
    [points, dark],
  );

  return <EChart option={option} height={320} ariaLabel={`Agua embalsada en ${name}, semana a semana`} />;
}
