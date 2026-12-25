import { FIRST_YEAR, YEAR_WEEKS, weekDates } from "@/constants/wildfires";
import type { BurnedArea } from "./api/incendios";
import { weekText } from "./hidraulica";
import { MAX_DESCRIPTION } from "./pagesSeo";

// The area burned in Spain, from EFFIS (OD-58). It's an estimate from satellites, which only see the
// fires of about 30 hectares or more: it's never mixed with the official statistics of the MITECO, and
// what the satellite maps is never called «number of fires».

export const FIRES_PATH = "/incendios";

const haFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const timesFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const dayFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", timeZone: "UTC" });

/** «302.131», as the source gives it. For the tables. */
export const formatHa = (area: number) => haFmt.format(area);

/** «302.000», «2.700», «350»: two or three figures that count. For the text. */
export function roundHa(area: number): string {
  const step = area >= 10_000 ? 1_000 : area >= 1_000 ? 100 : area >= 100 ? 10 : 1;
  return haFmt.format(Math.round(area / step) * step);
}

/** «23 de diciembre». */
export const dayText = (date: string) => dayFmt.format(new Date(`${date}T00:00:00Z`));

/** «del 16 al 22 de julio». */
export const burnedWeekText = (year: number, week: number) => {
  const { start, end } = weekDates(year, week);
  return weekText(start, end);
};

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const mean = (values: number[]) => sum(values) / values.length;

/** Until this average there is too little burned to compare: it's reached in the middle of March. */
const MIN_MEAN = 5_000;

export interface PastYear {
  year: number;
  /** Until the same week as the current year. */
  soFar: number;
  total: number;
}

export const pastYears = ({ history, weeks }: BurnedArea): PastYear[] =>
  Object.entries(history).map(([year, y]) => ({ year: Number(year), soFar: sum(y.weeks.slice(0, weeks.length)), total: y.total }));

export interface BurnedFigures {
  total: number;
  /** Of the years before, until the same week. */
  mean: number;
  /** Of the years before, in the whole year. */
  yearMean: number;
  /** False in the first weeks of the year, when the average is of very few hectares. */
  comparable: boolean;
  /** The years that had burned more by the same week, from most to least. */
  ahead: PastYear[];
  /** How many of the years before stayed under the average by the same week. */
  underMean: number;
  /** «2006 a 2025». */
  span: string;
}

export function burnedFigures(data: BurnedArea): BurnedFigures {
  const past = pastYears(data);
  const total = sum(data.weeks);
  const usual = mean(past.map((y) => y.soFar));
  return {
    total,
    mean: usual,
    yearMean: mean(past.map((y) => y.total)),
    comparable: usual >= MIN_MEAN,
    ahead: past.filter((y) => y.soFar > total).sort((a, b) => b.soFar - a.soFar),
    underMean: past.filter((y) => y.soFar < usual).length,
    span: `${FIRST_YEAR} a ${data.year - 1}`,
  };
}

/** «3,2 veces la media», «un 40 % más que la media», «casi lo mismo que la media». */
export function againstMean(total: number, usual: number): string {
  const ratio = total / usual;
  if (ratio >= 1.95) return `${timesFmt.format(ratio)} veces la media`;
  const change = Math.round((ratio - 1) * 100);
  return Math.abs(change) < 3 ? "casi lo mismo que la media" : `un ${Math.abs(change)} % ${change > 0 ? "más" : "menos"} que la media`;
}

/** Side in km of the square with this area: 302.131 ha are 3.021 km², a square of 55 km. */
export const squareSide = (area: number) => Math.round(Math.sqrt(area / 100));

export interface BurnedWeek {
  week: number;
  area: number;
  /** Of the same week in the years before. */
  mean: number;
  /** Since the 1st of January. */
  cumulative: number;
}

/** The weeks of the current year that are over, oldest first. */
export function burnedWeeks({ weeks, history }: BurnedArea): BurnedWeek[] {
  const past = Object.values(history);
  let cumulative = 0;
  return weeks.map((area, i) => {
    cumulative += area;
    return { week: i + 1, area, mean: mean(past.map((y) => y.weeks[i])), cumulative };
  });
}

/** The fewest weeks with more than half of what has burned, from most to least. Null if almost nothing has. */
export function worstWeeks(data: BurnedArea): { weeks: BurnedWeek[]; share: number } | null {
  const total = sum(data.weeks);
  if (total < 1_000) return null;
  const sorted = burnedWeeks(data).sort((a, b) => b.area - a.area);
  let burned = 0;
  const count = sorted.findIndex((w) => (burned += w.area) > total / 2) + 1;
  return { weeks: sorted.slice(0, count), share: (burned / total) * 100 };
}

export interface CumulativeSeries {
  /** Last day of each of the 52 weeks, as ISO dates of the current year. */
  ends: string[];
  /** Null in the weeks to come. */
  current: (number | null)[];
  mean: number[];
  previous: number[];
}

/** What had burned by the end of each week: this year, on average and the year before. */
export function cumulativeSeries({ year, weeks, history }: BurnedArea): CumulativeSeries {
  const all = Array.from({ length: YEAR_WEEKS }, (_, i) => i + 1);
  const past = Object.values(history);
  const until = (values: number[], week: number) => sum(values.slice(0, week));
  return {
    ends: all.map((week) => weekDates(year, week).end),
    current: all.map((week) => (week <= weeks.length ? until(weeks, week) : null)),
    mean: all.map((week) => mean(past.map((y) => until(y.weeks, week)))),
    previous: all.map((week) => until(history[year - 1].weeks, week)),
  };
}

export const firesTitle = "Superficie quemada por incendios en España";

const FALLBACK = "Cuánta superficie han quemado los incendios en España en lo que va de año, frente a la media desde 2006, según los satélites del sistema europeo EFFIS.";

export function firesDescription(data: BurnedArea | undefined): string {
  if (!data) return FALLBACK;
  const { total, mean: usual, comparable } = burnedFigures(data);
  // As in the first week of many years: «Unas 0 hectáreas» says nothing.
  if (!total) return FALLBACK;
  const start = `Unas ${roundHa(total)} hectáreas quemadas en España en ${data.year} hasta el ${dayText(data.until)}`;
  const text = comparable ? `${start}, ${againstMean(total, usual)} desde 2006. Estimación por satélite de EFFIS.` : `${start}. Estimación por satélite de EFFIS.`;
  return text.length <= MAX_DESCRIPTION ? text : FALLBACK;
}
