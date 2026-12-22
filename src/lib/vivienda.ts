import { PROVINCES } from "@/constants/provinces";
import type { HousingSeries, HousingValues } from "./api/vivienda";
import { formatEuroPeriod } from "./api/eurostat";
import { MAX_DESCRIPTION, periodText } from "./pagesSeo";
import { provinceSlug } from "./provincias";
import { listText } from "./reservoirNames";

// The appraised value of housing, from the Ministerio de Vivienda (OD-65).

export const HOUSING_PATH = "/vivienda";

/** «/vivienda?provincia=cadiz»: the same page, with that province in the chart. */
export const housingProvincePath = (name: string) => `${HOUSING_PATH}?provincia=${provinceSlug(name)}`;

const euroFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const percentFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** «2355 €/m²». */
export const formatValue = (value: number) => `${euroFmt.format(value)} €/m²`;

/** «+12,5 %», «−0,4 %», «0,0 %»: with one decimal, as the Ministry gives it. */
export function formatPercent(percent: number): string {
  const text = percentFmt.format(Math.abs(percent));
  if (text === "0,0") return "0,0 %";
  return `${percent > 0 ? "+" : "−"}${text} %`;
}

export interface HousingFigures {
  /** Of the last quarter published. */
  value: number | null;
  yearAgo: number | null;
  /** Change in a year, in percent. */
  change: number | null;
}

/** Last quarter of a series and the same one of the year before; a gap stays a gap. */
export function housingFigures(values: HousingSeries): HousingFigures {
  const value = values.at(-1) ?? null;
  const yearAgo = values.at(-5) ?? null;
  return { value, yearAgo, change: value != null && yearAgo != null ? (value / yearAgo - 1) * 100 : null };
}

/** «un 12,5 % más que un año antes». */
export function yearChangeText(change: number): string {
  const text = percentFmt.format(Math.abs(change));
  return text === "0,0" ? "lo mismo que un año antes" : `un ${text} % ${change > 0 ? "más" : "menos"} que un año antes`;
}

export interface HousingProvince extends HousingFigures {
  code: string;
  name: string;
  slug: string;
  /** Against the average of Spain, in percent. */
  againstSpain: number | null;
}

/** Every province, in alphabetical order. */
export function housingProvinces(data: HousingValues): HousingProvince[] {
  const spain = housingFigures(data.spain).value;
  return PROVINCES.filter(({ code }) => data.provinces[code])
    .map(({ code, name }) => {
      const figures = housingFigures(data.provinces[code]);
      const againstSpain = figures.value != null && spain != null ? (figures.value / spain - 1) * 100 : null;
      return { code, name, slug: provinceSlug(name), ...figures, againstSpain };
    })
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** The provinces with the least and the most of a figure, leaving out those without it. */
export function extremes(provinces: HousingProvince[], key: "value" | "change"): [HousingProvince, HousingProvince] | null {
  const known = provinces.filter((p) => p[key] != null).sort((a, b) => a[key]! - b[key]!);
  return known.length ? [known[0], known.at(-1)!] : null;
}

/** Before the fall that followed the crisis of 2008; the series hit bottom in 2014. */
const CRISIS_END = "2014";

/** The highest value of a series before the crisis of 2008, with its quarter. */
export function bubblePeak({ quarters }: HousingValues, values: HousingSeries): { quarter: string; value: number } | null {
  let peak: { quarter: string; value: number } | null = null;
  values.forEach((value, i) => {
    if (value != null && quarters[i] < CRISIS_END && (!peak || value > peak.value)) peak = { quarter: quarters[i], value };
  });
  return peak;
}

/**
 * What is missing in a series, or null if it is whole: «La serie empieza en el primer trimestre
 * de 2004. No hay dato de T3 2013.»
 */
export function gapsText({ quarters }: HousingValues, values: HousingSeries): string | null {
  const start = values.findIndex((v) => v != null);
  if (start === -1) return "El Ministerio no da ningún dato de esta provincia.";
  const gaps = quarters.filter((_, i) => i > start && values[i] == null);
  const sentences = [
    ...(start > 0 ? [`La serie empieza en ${periodText(quarters[start])}.`] : []),
    ...(gaps.length ? [`No hay dato de ${listText(gaps.map(formatEuroPeriod))}: no había tasaciones suficientes.`] : []),
  ];
  return sentences.length ? sentences.join(" ") : null;
}

export function housingTitle(data: HousingValues | undefined): string {
  const value = data && housingFigures(data.spain).value;
  return value ? `Valor de la vivienda por provincias: ${formatValue(value)}` : "Valor de la vivienda por provincias";
}

export function housingDescription(data: HousingValues | undefined): string {
  const fallback = "Cuánto vale el metro cuadrado de vivienda en cada provincia según las tasaciones, cada trimestre desde 1995.";
  if (!data) return fallback;
  const { value, change } = housingFigures(data.spain);
  if (value == null || change == null) return fallback;
  const text =
    `El metro cuadrado de vivienda se tasó en ${euroFmt.format(value)} € de media en ${periodText(data.quarters.at(-1)!)}, ` +
    `${yearChangeText(change)}. Por provincias, desde 1995.`;
  return text.length <= MAX_DESCRIPTION ? text : fallback;
}
