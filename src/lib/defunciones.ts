import { COMMUNITIES, UNSETTLED_WEEKS, parseWeek, referenceYears, sameWeekIn, weekDates, weeksIn } from "@/constants/deaths";
import type { DeathSeriesValues, WeeklyDeaths } from "./api/defunciones";
import { weekText } from "./hidraulica";
import { MAX_DESCRIPTION } from "./pagesSeo";
import { provinceSlug } from "./provincias";
import { listText } from "./reservoirNames";

// The deaths of each week, from the INE (EDeS, OD-54). «Usual» is only what happened on the same
// dates of other years: neither expected deaths nor deaths put down to a cause, which the EDeS
// doesn't give.

export const DEATHS_PATH = "/defunciones";

/** Weeks in the chart and in the table: a year. */
export const SHOWN_WEEKS = 52;

const countFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const percentFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** «8287», «12.345». */
export const formatDeaths = (value: number) => countFmt.format(value);

export interface Place {
  /** INE code; null for Spain. */
  code: string | null;
  name: string;
  slug: string;
  /** «en España», «en la Comunidad de Madrid». */
  inside: string;
}

export const SPAIN: Place = { code: null, name: "España", slug: "", inside: "en España" };

const WITH_ARTICLE = new Set(["10", "13", "14"]);

export const PLACES: Place[] = COMMUNITIES.map(({ code, name }) => ({
  code,
  name,
  slug: provinceSlug(name),
  inside: `en ${WITH_ARTICLE.has(code) ? "la " : ""}${name}`,
})).sort((a, b) => a.name.localeCompare(b.name, "es"));

/** The place of `?comunidad=`; Spain if there is none. */
export const placeBySlug = (slug: string | null) => PLACES.find((p) => p.slug === slug) ?? SPAIN;

export const seriesOf = (data: WeeklyDeaths, place: Place): DeathSeriesValues =>
  place.code ? (data.communities[place.code] ?? []) : data.spain;

/** What happened on the same dates of the years it is compared with. */
export interface Usual {
  mean: number;
  min: number;
  max: number;
}

const usualOf = (values: number[]): Usual => ({
  mean: values.reduce((a, b) => a + b, 0) / values.length,
  min: Math.min(...values),
  max: Math.max(...values),
});

/** The deaths of a week number in a year, or null without them. */
function valueIn({ weeks }: WeeklyDeaths, values: DeathSeriesValues, year: number, week: number): number | null {
  return values[weeks.indexOf(sameWeekIn(year, week))] ?? null;
}

/** The same week of the five years it is compared with, or null if any of them is missing. */
export function usualFor(data: WeeklyDeaths, values: DeathSeriesValues, index: number): Usual | null {
  const { year, week } = parseWeek(data.weeks[index]);
  const others = referenceYears(year).map((y) => valueIn(data, values, y, week));
  return others.every((v) => v != null) ? usualOf(others) : null;
}

export type Position = "above" | "within" | "below";

export const positionOf = (value: number, { min, max }: Usual): Position => (value > max ? "above" : value < min ? "below" : "within");

export interface DeathWeek {
  code: string;
  start: string;
  end: string;
  deaths: number | null;
  usual: Usual | null;
  /** False in the last weeks of the publication, still without all their deaths. */
  settled: boolean;
  /** Null without figures to compare, or while the week isn't settled. */
  position: Position | null;
}

/** The last year, week by week, oldest first. */
export function deathWeeks(data: WeeklyDeaths, place: Place): DeathWeek[] {
  const values = seriesOf(data, place);
  const first = Math.max(0, data.weeks.length - SHOWN_WEEKS);
  return data.weeks.slice(first).map((code, i) => {
    const index = first + i;
    const deaths = values[index] ?? null;
    const usual = usualFor(data, values, index);
    const settled = index < data.weeks.length - UNSETTLED_WEEKS;
    return {
      code,
      ...weekDates(code),
      deaths,
      usual,
      settled,
      position: settled && deaths != null && usual ? positionOf(deaths, usual) : null,
    };
  });
}

/** A week with everything needed to talk about it. */
export type FullWeek = DeathWeek & { deaths: number; usual: Usual; position: Position };

const isFull = (week: DeathWeek): week is FullWeek => week.position != null;

/** The last week that can make the headline: settled, with its figure and with what to compare it. */
export const headlineWeek = (weeks: DeathWeek[]): FullWeek | null => weeks.filter(isFull).at(-1) ?? null;

/** How many of the settled weeks fall out of the range of the other years. */
export function outOfRange(weeks: DeathWeek[]): { total: number; above: number; below: number } {
  const full = weeks.filter(isFull);
  const count = (position: Position) => full.filter((w) => w.position === position).length;
  return { total: full.length, above: count("above"), below: count("below") };
}

export interface YearSoFar {
  year: number;
  weeks: number;
  deaths: number;
  usual: Usual;
}

/** With fewer weeks than these, the total of the year says no more than the week. */
const MIN_YEAR_WEEKS = 4;

/** The deaths of the year up to the headline week, and in the same weeks of the other years. */
export function yearSoFar(data: WeeklyDeaths, place: Place, until: string): YearSoFar | null {
  const { year, week } = parseWeek(until);
  if (week < MIN_YEAR_WEEKS) return null;
  const values = seriesOf(data, place);
  // Without its week 53, a year adds the first one of the next: the same number of weeks in all.
  const total = (y: number) => {
    let sum = 0;
    for (let w = 1; w <= week; w++) {
      const value = valueIn(data, values, y, w);
      if (value == null) return null;
      sum += value;
    }
    return sum;
  };
  const deaths = total(year);
  const others = referenceYears(year).map(total);
  return deaths != null && others.every((v) => v != null) ? { year, weeks: week, deaths, usual: usualOf(others) } : null;
}

/** Below this average, a percentage exaggerates a few deaths: the difference goes in people. */
const MIN_FOR_PERCENT = 100;

/** «un 3,1 % más que la media», «5 menos que la media» or «lo mismo que la media». */
export function againstMean(deaths: number, { mean }: Usual): string {
  const diff = deaths - mean;
  const more = diff > 0 ? "más" : "menos";
  if (mean >= MIN_FOR_PERCENT) {
    const text = percentFmt.format(Math.abs(diff / mean) * 100);
    return text === "0,0" ? "lo mismo que la media" : `un ${text} % ${more} que la media`;
  }
  const people = Math.round(Math.abs(diff));
  return people === 0 ? "lo mismo que la media" : `${people} ${more} que la media`;
}

/** «2019, 2022, 2023, 2024 y 2025». */
export const referenceText = (code: string) => listText(referenceYears(parseWeek(code).year).map(String));

/** «del 16 al 22 de noviembre de 2026», with both years around New Year's Eve. */
export function weekRangeText({ start, end }: Pick<DeathWeek, "start" | "end">): string {
  const [from, to] = [start.slice(0, 4), end.slice(0, 4)];
  const text = weekText(start, end);
  return from === to ? `${text} de ${to}` : `${text.replace(" al ", ` de ${from} al `)} de ${to}`;
}

const shortFmt = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "short", timeZone: "UTC" });

/** «16 – 22 nov 2026» or «30 nov – 6 dic 2026», for the table. */
export function shortWeekText({ start, end }: Pick<DeathWeek, "start" | "end">): string {
  const [from, to] = [start, end].map((date) => shortFmt.format(new Date(`${date}T00:00:00Z`)));
  const [first, last] = [start.slice(0, 4), end.slice(0, 4)];
  const begin = start.slice(0, 7) === end.slice(0, 7) ? from.split(" ")[0] : first === last ? from : `${from} ${first}`;
  return `${begin} – ${to} ${last}`;
}

/** Settled weeks with more than twice the deaths of any of the other years: they need a word. */
export const farAbove = (weeks: DeathWeek[]) => weeks.filter(isFull).filter((w) => w.deaths > 2 * w.usual.max);

export const POSITION_LABEL: Record<Position, string> = {
  above: "Por encima",
  within: "Dentro",
  below: "Por debajo",
};

/** Whether the year has a week 53, which needs explaining. */
export const hasWeek53 = (year: number) => weeksIn(year) === 53;

export const deathsTitle = "Defunciones por semana en España y comunidades";

const FALLBACK = "Cuántas personas mueren cada semana en España y en cada comunidad, y si son más o menos que en las mismas fechas de otros años. Datos del INE.";

export function deathsDescription(data: WeeklyDeaths | undefined): string {
  const week = data && headlineWeek(deathWeeks(data, SPAIN));
  if (!week) return FALLBACK;
  const text =
    `En la semana ${weekRangeText(week)} murieron en España ${formatDeaths(week.deaths)} personas. ` +
    "Por comunidades y frente a otros años, con datos del INE.";
  return text.length <= MAX_DESCRIPTION ? text : FALLBACK;
}
