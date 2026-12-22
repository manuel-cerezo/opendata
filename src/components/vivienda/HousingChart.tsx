import { useMemo } from "react";
import EChart from "@/components/charts/EChart";
import { chartTheme, timeSeriesOption } from "@/components/charts/options";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import type { HousingValues } from "@/lib/api/vivienda";
import { useTheme } from "@/lib/useTheme";

interface Props {
  data: HousingValues;
  /** Drawn next to Spain. */
  province?: { code: string; name: string };
  label: string;
}

/** The appraised value of each quarter since 1995, in Spain and in a province. */
export default function HousingChart({ data, province, label }: Props) {
  const { theme } = useTheme();
  const code = province?.code;
  const name = province?.name;

  const option = useMemo(() => {
    const t = chartTheme();
    return timeSeriesOption(
      data.quarters.map(formatEuroPeriod),
      [
        { name: "España", color: t.series[1], values: data.spain },
        ...(code && name ? [{ name, color: t.series[2], values: data.provinces[code] }] : []),
      ],
      t,
      {
        unit: "€/m²",
        decimals: 0,
        zoom: false,
        smooth: false,
        fromZero: true,
        // The quarters without enough appraisals stay blank.
        gaps: true,
        labelWhen: (i) => /^\d{3}[05]-Q1$/.test(data.quarters[i]),
        axisLabel: (category) => category.slice(-4),
      },
    );
  }, [data, code, name, theme]);

  return <EChart option={option} height={320} ariaLabel={label} />;
}
