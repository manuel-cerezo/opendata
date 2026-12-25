import { OIL_GRADES, OIL_MARKETS, addDays, type OilGrade } from "@/constants/oliveOil";
import type { MarketPrice, OliveOilPrices } from "./api/aceite";
import { weekRangeText } from "./defunciones";
import { MAX_DESCRIPTION } from "./pagesSeo";

// What olive oil is paid at the mill, from the European Commission (OD-64). It isn't what it costs
// in a shop: it's never turned into litres nor compared with it.

export const OIL_PATH = "/aceite";

/** Weeks in the table: a year. */
export const SHOWN_WEEKS = 52;

const kiloFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Euros per kilo from the euros per 100 kg of the source: 300.12 → «3,00». */
export const formatKilo = (price: number) => kiloFmt.format(price / 100);

/** «3,00 €/kg». */
export const formatPrice = (price: number) => `${formatKilo(price)} €/kg`;

/** The seven days of a week, from its Monday. */
export const weekOf = (monday: string) => ({ start: monday, end: addDays(monday, 6) });

/** «del 14 al 20 de diciembre de 2026». */
export const weekText = (monday: string) => weekRangeText(weekOf(monday));

export interface OilFigures {
  price: number | null;
  /** In percent; null if either week is missing. */
  weekChange: number | null;
  yearChange: number | null;
}

/** The last week of a grade, against the one before and the one 52 weeks earlier. */
export function oilFigures(data: OliveOilPrices, grade: OilGrade): OilFigures {
  const values = data.spain[grade];
  const price = values.at(-1) ?? null;
  const against = (before: number | null | undefined) => (price != null && before != null ? (price / before - 1) * 100 : null);
  return { price, weekChange: against(values.at(-2)), yearChange: against(values.at(-53)) };
}

/** «un 1,7 % menos que la semana anterior», «lo mismo que un año antes». */
export function changeText(change: number, than: string): string {
  const text = percentFmt.format(Math.abs(change));
  return text === "0,0" ? `lo mismo que ${than}` : `un ${text} % ${change > 0 ? "más" : "menos"} que ${than}`;
}

export interface WeekPrice {
  week: string;
  price: number;
}

/** The dearest and the cheapest week of a grade in the whole series. */
export function extremes({ weeks, spain }: OliveOilPrices, grade: OilGrade): { low: WeekPrice; high: WeekPrice } | null {
  const known = weeks.flatMap((week, i) => (spain[grade][i] == null ? [] : [{ week, price: spain[grade][i]! }]));
  if (!known.length) return null;
  return {
    low: known.reduce((a, b) => (b.price < a.price ? b : a)),
    high: known.reduce((a, b) => (b.price > a.price ? b : a)),
  };
}

export type OilWeek = { week: string } & Record<OilGrade, number | null>;

/** The last `count` weeks, oldest first; all of them without it. */
export function oilWeeks({ weeks, spain }: OliveOilPrices, count = weeks.length): OilWeek[] {
  const first = Math.max(0, weeks.length - count);
  return weeks.slice(first).map((week, i) => ({
    week,
    extra: spain.extra[first + i],
    virgin: spain.virgin[first + i],
    lampante: spain.lampante[first + i],
  }));
}

/** The weeks without a national average in some grade. */
export const gapWeeks = (data: OliveOilPrices) =>
  oilWeeks(data).filter((w) => OIL_GRADES.some(({ key }) => w[key] == null)).map((w) => w.week);

export type OilMarket = { code: string; name: string } & Record<OilGrade, MarketPrice | null>;

/** The markets with some price, in alphabetical order. */
export const oilMarkets = (data: OliveOilPrices): OilMarket[] =>
  OIL_MARKETS.flatMap(({ code, name }) => {
    const prices = data.markets[code];
    return prices && OIL_GRADES.some(({ key }) => prices[key]) ? [{ code, name, ...prices }] : [];
  }).sort((a, b) => a.name.localeCompare(b.name, "es"));

/** How much of the series the chart shows. */
export const PERIODS = [
  { key: "all", label: "Desde 2004", weeks: undefined },
  { key: "five", label: "Cinco años", weeks: 5 * 52 + 1 },
  { key: "year", label: "Un año", weeks: 53 },
] as const;

export type Period = (typeof PERIODS)[number]["key"];

export const oilTitle = "Precio del aceite de oliva en origen, semana a semana";

const FALLBACK = "A cuánto se paga el aceite de oliva en origen, por categoría, cada semana desde 2004. Es el precio en la almazara, no el del supermercado.";

export function oilDescription(data: OliveOilPrices | undefined): string {
  const price = data && oilFigures(data, "extra").price;
  if (!price) return FALLBACK;
  const start = `El aceite de oliva virgen extra se pagó a ${formatPrice(price)} en origen, no en la tienda, en la semana ${weekText(data.weeks.at(-1)!)}.`;
  const whole = `${start} Por categoría, desde 2004.`;
  return [whole, start].find((text) => text.length <= MAX_DESCRIPTION) ?? FALLBACK;
}
