import { PROVINCES } from "@/constants/provinces";
import type { Affiliates, RegisteredUnemployment, UnemploymentMap } from "./api/paro";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";
import { provinceSlug } from "./provincias";
import { changeText, formatChange, formatPeople, formatRate, monthAndYear, monthName, registeredFigures, type RegisteredFigures } from "./unemployment";

// The pages of unemployment: Spain and each province (OD-49).

export const PARO_PATH = "/paro";

/** «/paro/cadiz»: the same slug as the pages of its reservoirs and of its fuel prices. */
export const paroProvincePath = (name: string) => `${PARO_PATH}/${provinceSlug(name)}`;

export interface UnemploymentProvince {
  code: string;
  name: string;
  slug: string;
  figures: RegisteredFigures;
  /** Of the EPA, in percent; null without it. */
  rate: number | null;
  /** Affiliates to the Social Security (OD-55); null without them. */
  affiliates: RegisteredFigures | null;
}

/**
 * The provinces with a year of registered unemployment, in alphabetical order, with their rate
 * of the EPA and their affiliates to the Social Security.
 */
export function unemploymentProvinces(registered: RegisteredUnemployment, rates?: UnemploymentMap, affiliates?: Affiliates): UnemploymentProvince[] {
  return PROVINCES.flatMap((p) => {
    const figures = registeredFigures(registered.months, registered.provinces[p.code]);
    if (!figures) return [];
    const affiliated = affiliates ? registeredFigures(affiliates.months, affiliates.provinces[p.code]) : null;
    return [{ code: p.code, name: p.name, slug: provinceSlug(p.name), figures, rate: rates?.rates[p.code] ?? null, affiliates: affiliated }];
  }).sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** «En noviembre de 2026 había 98.200 personas apuntadas al paro en Cádiz: …». */
export function registeredSentence(figures: RegisteredFigures, place: string): string {
  const people = figures.count >= 1_000_000 ? `${formatPeople(figures.count)} de personas` : `${formatPeople(figures.count)} personas`;
  return (
    `En ${monthAndYear(figures.month)} había ${people} apuntadas al paro en ${place}: ` +
    `${changeText(figures.monthChange, figures.monthPercent, `en ${monthName(figures.previousMonth)}`)} y ` +
    `${changeText(figures.yearChange, figures.yearPercent, "hace un año")}.`
  );
}

/** «noviembre» → «Noviembre». */
const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

function firstShort(titles: string[]): string {
  return titles.find((title) => title.length < MAX_TITLE) ?? titles.at(-1)!;
}

function firstFitting(descriptions: string[]): string {
  return descriptions.find((text) => text.length <= MAX_DESCRIPTION) ?? descriptions.at(-1)!;
}

/** For «paro Cádiz»: «Paro en Cádiz: 98.200 personas en noviembre de 2026». */
export function paroProvinceTitle(name: string, figures: RegisteredFigures): string {
  const count = formatPeople(figures.count);
  return firstShort([
    `Paro en ${name}: ${count} personas en ${monthAndYear(figures.month)}`,
    `Paro en ${name}: ${count} en ${monthAndYear(figures.month)}`,
    `Paro en ${name}, ${monthName(figures.month)} de ${figures.month.slice(0, 4)}`,
  ]);
}

export function paroProvinceDescription(name: string, figures: RegisteredFigures, rate: number | null): string {
  const year = `${capitalize(monthAndYear(figures.month))}: ${formatPeople(figures.count)} personas en el paro registrado en ${name}, ${formatChange(figures.yearPercent)} en un año`;
  const epa = rate === null ? "" : ` Tasa de paro de la EPA: ${formatRate(rate)} %.`;
  return firstFitting([
    `${year}.${epa} Mes a mes, con datos del SEPE.`,
    `${year}.${epa}`,
    `${year}.`,
  ]);
}

export function paroSpainTitle(month: string): string {
  return firstShort([`Paro registrado por provincias, ${monthAndYear(month)}`, `Paro por provincias, ${monthAndYear(month)}`]);
}

export function paroSpainDescription(spain: RegisteredFigures): string {
  const start = `${capitalize(monthAndYear(spain.month))}: ${formatPeople(spain.count)} de personas en el paro registrado, ${formatChange(spain.yearPercent)} en un año`;
  return firstFitting([`${start}. El paro de cada provincia, mes a mes, y su tasa de la EPA.`, `${start}.`]);
}
