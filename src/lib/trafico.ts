import { PROVINCES } from "@/constants/provinces";
import type { RoadDeaths, YearToDate } from "./api/trafico";
import { MAX_DESCRIPTION } from "./pagesSeo";

// People dead on the roads of Spain, from the DGT (OD-61).

export const TRAFFIC_PATH = "/trafico";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const SHORT_MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

const numberFmt = new Intl.NumberFormat("es-ES");
/** «1015», «79.925»: es-ES leaves four digits without a separator, as the RAE says. */
export const formatCount = (value: number) => numberFmt.format(value);

/** "2026-12-16" → "16 de diciembre de 2026"; without the year, "16 de diciembre". */
export function dayText(iso: string, withYear = true): string {
  const [year, month, day] = iso.split("-").map(Number);
  return `${day} de ${MONTHS[month - 1]}${withYear ? ` de ${year}` : ""}`;
}

/** The name of a month, from its index. */
export const monthName = (month: number) => MONTHS[month];

/** Change against the year before, in percent, or null if there was nothing to compare with. */
export function percentChange({ previous, current }: YearToDate): number | null {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}

/**
 * «74 menos que en 2025 (−7 %)», «12 más que en 2025», «los mismos que en 2025», with the
 * percentage when it means something: the DGT gives it only if the year before had more than 100.
 */
export function changeText(figure: YearToDate, against: string): string {
  const difference = figure.current - figure.previous;
  if (difference === 0) return `los mismos que ${against}`;
  const share = figure.previous > 100 ? ` (${shortChange(figure)})` : "";
  return `${formatCount(Math.abs(difference))} ${difference < 0 ? "menos" : "más"} que ${against}${share}`;
}

/** "−7 %", "+3", "0": the change of a province, as the DGT gives it. */
export function shortChange(figure: YearToDate): string {
  const difference = figure.current - figure.previous;
  if (figure.previous > 100) {
    const percent = Math.round(percentChange(figure)!);
    return percent === 0 ? "0 %" : `${percent > 0 ? "+" : "−"}${Math.abs(percent)} %`;
  }
  return difference === 0 ? "0" : `${difference > 0 ? "+" : "−"}${Math.abs(difference)}`;
}

export function trafficTitle(data: RoadDeaths | undefined): string {
  return data ? `Muertos en carretera en ${data.year}: ${formatCount(data.spain.deaths.current)}` : "Muertos en carretera";
}

export function trafficDescription(data: RoadDeaths | undefined): string {
  const fallback = "Cuántas personas mueren en las carreteras de España, mes a mes y provincia a provincia, con datos de la DGT.";
  if (!data) return fallback;
  const { deaths } = data.spain;
  const text =
    `${formatCount(deaths.current)} muertos en las carreteras interurbanas de España en ${data.year}, hasta el ` +
    `${dayText(data.until, false)}: ${changeText(deaths, `en ${data.year - 1}`)}. Mes a mes y por provincia.`;
  return text.length <= MAX_DESCRIPTION ? text : fallback;
}

/** Whole years of the monthly series, with their dead: from 1993 to the last complete one. */
export function yearlyDeaths(data: RoadDeaths): { year: number; deaths: number; provisional: boolean }[] {
  // The current year has 12 months in December, but the last one may be half way through.
  const whole = (year: number) => year < data.year || data.until.endsWith("-12-31");
  return Object.entries(data.months)
    .filter(([year, months]) => months.length === 12 && whole(Number(year)))
    .map(([year, months]) => ({
      year: Number(year),
      deaths: months.reduce((a, b) => a + b, 0),
      provisional: data.provisional.includes(Number(year)),
    }));
}

/** Index of the last month in the report, and whether it is complete. */
export function lastMonth(data: RoadDeaths): { month: number; complete: boolean } {
  const [year, month, day] = data.until.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { month: month - 1, complete: day === lastDay };
}

export interface ProvinceRow {
  code: string;
  name: string;
  deaths: YearToDate;
  /** The last year of the yearbook: dead at 30 days and crashes with victims, all the roads. */
  yearbookDeaths: number;
  yearbookCrashes: number;
}

/** Every province, in the order of PROVINCES. */
export function provinceRows(data: RoadDeaths): ProvinceRow[] {
  return PROVINCES.filter(({ code }) => data.provinces[code]).map(({ code, name }) => {
    const p = data.provinces[code];
    return {
      code,
      name,
      deaths: p.deaths,
      yearbookDeaths: p.yearbook.deaths.at(-1)!,
      yearbookCrashes: p.yearbook.crashes.at(-1)!,
    };
  });
}
