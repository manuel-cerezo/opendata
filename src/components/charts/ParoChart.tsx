import { useMemo } from "react";
import EChart from "./EChart";
import { chartTheme, timeSeriesOption } from "./options";
import { useTheme } from "@/lib/useTheme";
import type { MonthlyByProvince } from "@/lib/api/paro";
import type { SeriesColor } from "./options";
import { monthAndYear } from "@/lib/unemployment";

const SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

interface Props {
  data: MonthlyByProvince;
  /** INE code of the province; Spain without it. */
  code?: string;
  label: string;
  /** Of the line, in its tooltip: «Paro registrado» or «Afiliados». */
  name?: string;
  color?: SeriesColor;
}

/** Registered unemployment or affiliates of every month, in Spain or in a province. */
export default function ParoChart({ data, code, label, name = "Paro registrado", color = "rust" }: Props) {
  const { theme } = useTheme();

  const option = useMemo(() => {
    const t = chartTheme();
    const values = (code ? data.provinces[code] : data.spain) ?? [];
    const categories = data.months.map(monthAndYear);
    // A label each quarter: «ene 26», «abr», «jul», «oct».
    const monthOf = (month: string) => Number(month.slice(5, 7)) - 1;
    const short = new Map(
      data.months.map((month, i) => {
        const name = SHORT[monthOf(month)];
        return [categories[i], month.endsWith("-01") ? `${name} ${month.slice(2, 4)}` : name];
      }),
    );
    return timeSeriesOption(categories, [{ name, color: t.series[color], values }], t, {
      unit: "personas",
      decimals: 0,
      zoom: false,
      smooth: false,
      labelWhen: (i) => monthOf(data.months[i]) % 3 === 0,
      axisLabel: (category) => short.get(category) ?? category,
    });
  }, [data, code, name, color, theme]);

  return <EChart option={option} height={280} ariaLabel={label} />;
}
