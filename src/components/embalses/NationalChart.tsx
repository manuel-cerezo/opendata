import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { chartTheme, timeSeriesOption } from "@/components/charts/options";
import type { ReservoirSnapshot } from "@/lib/api/embalses";
import { formatDate } from "@/lib/format";
import { useTheme } from "@/lib/useTheme";

/** How full all the reservoirs were, week by week. */
export default function NationalChart({ history }: { history: ReservoirSnapshot["history"] }) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const year = (i: number) => history[i]?.[0].slice(0, 4);
    return timeSeriesOption(
      history.map(([date]) => formatDate(date)),
      [{ name: "Lleno", color: t.waterLine, fill: t.water, values: history.map(([, percent]) => percent) }],
      t,
      {
        unit: "%",
        decimals: 0,
        area: true,
        fromZero: true,
        max: 100,
        smooth: false,
        zoom: false,
        // One label per year, on its first week.
        labelWhen: (i) => i > 0 && year(i) !== year(i - 1),
        axisLabel: (day) => day.slice(-4),
      },
    );
  }, [history, theme]);

  return <EChart option={option} height={260} ariaLabel="Agua embalsada en España en los últimos diez años" />;
}
