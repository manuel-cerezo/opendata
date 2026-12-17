import { EURIBOR, MORTGAGE_RATE } from "@/constants/ineIndicators";
import type { MortgageSeries } from "./api/hipotecas";
import type { InePoint } from "./api/ine";
import { MAX_DESCRIPTION, periodText } from "./pagesSeo";

// The Euríbor and the average rate of the mortgages (OD-51), for /euribor and its SEO.

export const EURIBOR_PATH = "/euribor";

const rateFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 3, maximumFractionDigits: 3 });

/** «3,314 %»: with three decimals, as the Banco de España publishes it. */
export const formatRate = (rate: number) => `${rateFmt.format(rate)} %`;

export interface Reading {
  period: string;
  value: number;
}

/** Value of each month, by period. */
const byPeriod = (points: InePoint[] = []) => new Map(points.filter((p): p is [string, number] => p[1] != null));

/** Last month with a value. */
export function latestReading(points: InePoint[] = []): Reading | null {
  for (let i = points.length - 1; i >= 0; i--) {
    const [period, value] = points[i];
    if (value != null) return { period, value };
  }
  return null;
}

/** «2026-11» → «2026-10» (months = -1) or «2025-11» (months = -12). */
export function shiftPeriod(period: string, months: number): string {
  const [year, month] = period.split("-").map(Number);
  const index = year * 12 + month - 1 + months;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** «en octubre», or «en diciembre de 2025» when the year is another. */
export function monthText(period: string, from: string): string {
  const text = periodText(period);
  return `en ${period.slice(0, 4) === from.slice(0, 4) ? text.replace(/ de \d{4}$/, "") : text}`;
}

/** Below half a thousandth, two rates are the same. */
const SAME = 0.0005;

/** «0,075 puntos más que en octubre», «lo mismo que en octubre» or null without that month. */
export function changeText(points: InePoint[] | undefined, latest: Reading, months: number): string | null {
  const period = shiftPeriod(latest.period, months);
  const before = byPeriod(points).get(period);
  if (before == null) return null;
  const diff = latest.value - before;
  const when = monthText(period, latest.period);
  if (Math.abs(diff) < SAME) return `lo mismo que ${when}`;
  return `${rateFmt.format(Math.abs(diff))} puntos ${diff > 0 ? "más" : "menos"} que ${when}`;
}

export function euriborTitle(data: MortgageSeries | undefined): string {
  const latest = latestReading(data?.[EURIBOR]);
  return latest ? `Euríbor hoy: ${formatRate(latest.value)} en ${periodText(latest.period)}` : "Euríbor hoy";
}

export function euriborDescription(data: MortgageSeries | undefined): string {
  const latest = latestReading(data?.[EURIBOR]);
  const fallback = "El Euríbor a un año y el tipo medio de las hipotecas en España, mes a mes desde 1999, con datos del Banco de España.";
  if (!latest) return fallback;
  const change = changeText(data?.[EURIBOR], latest, -1);
  const text =
    `El Euríbor a un año fue del ${formatRate(latest.value)} de media en ${periodText(latest.period)}` +
    `${change ? `, ${change}` : ""}. Y el tipo de las hipotecas, mes a mes desde 1999.`;
  return text.length <= MAX_DESCRIPTION ? text : fallback;
}

export interface MonthRow {
  period: string;
  euribor: number | null;
  mortgage: number | null;
}

/** The last months of the Euríbor, the newest first, with the mortgage rate of each. */
export function recentMonths(data: MortgageSeries, count: number): MonthRow[] {
  const mortgage = byPeriod(data[MORTGAGE_RATE]);
  return (data[EURIBOR] ?? [])
    .slice(-count)
    .reverse()
    .map(([period, euribor]) => ({ period, euribor, mortgage: mortgage.get(period) ?? null }));
}

export interface YearRow {
  year: string;
  euribor: number | null;
  mortgage: number | null;
  /** Months of the Euríbor behind the average: under 12 in the current year. */
  months: number;
}

const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

/** The average of each year since 1999, the newest first. */
export function yearlyAverages(data: MortgageSeries): YearRow[] {
  const years = new Map<string, { euribor: number[]; mortgage: number[] }>();
  const add = (points: InePoint[] = [], key: "euribor" | "mortgage") => {
    for (const [period, value] of points) {
      if (value == null) continue;
      const year = period.slice(0, 4);
      if (!years.has(year)) years.set(year, { euribor: [], mortgage: [] });
      years.get(year)![key].push(value);
    }
  };
  add(data[EURIBOR], "euribor");
  add(data[MORTGAGE_RATE], "mortgage");
  return [...years]
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([year, v]) => ({ year, euribor: average(v.euribor), mortgage: average(v.mortgage), months: v.euribor.length }));
}
