// Las defunciones semanales del INE (EDeS, OD-54): sus series y con qué años se comparan.
// Lo usan la página /defunciones y scripts/actualizar-defunciones.mjs, así que no importa nada.

export interface DeathSeries {
  /** INE code of the community. */
  code: string;
  name: string;
  /** Series of the INE (table 35177, «Dato base»). */
  cod: string;
  /** How the INE names it, to be sure that the series is the right one. */
  ine: string;
}

export const SPAIN_DEATHS = { cod: "EDES52", ine: "Total Nacional" };
/** Dead in Spain who lived abroad: they are in the total, but in no community. */
export const NON_RESIDENT_DEATHS = { cod: "EDES37897", ine: "No residente" };

export const COMMUNITIES: DeathSeries[] = [
  { code: "01", name: "Andalucía", cod: "EDES123", ine: "Andalucía" },
  { code: "02", name: "Aragón", cod: "EDES122", ine: "Aragón" },
  { code: "03", name: "Asturias", cod: "EDES121", ine: "Asturias, Principado de" },
  { code: "04", name: "Baleares", cod: "EDES120", ine: "Balears, Illes" },
  { code: "05", name: "Canarias", cod: "EDES119", ine: "Canarias" },
  { code: "06", name: "Cantabria", cod: "EDES118", ine: "Cantabria" },
  { code: "07", name: "Castilla y León", cod: "EDES117", ine: "Castilla y León" },
  { code: "08", name: "Castilla-La Mancha", cod: "EDES116", ine: "Castilla - La Mancha" },
  { code: "09", name: "Cataluña", cod: "EDES115", ine: "Cataluña" },
  { code: "10", name: "Comunidad Valenciana", cod: "EDES114", ine: "Comunitat Valenciana" },
  { code: "11", name: "Extremadura", cod: "EDES113", ine: "Extremadura" },
  { code: "12", name: "Galicia", cod: "EDES112", ine: "Galicia" },
  { code: "13", name: "Comunidad de Madrid", cod: "EDES111", ine: "Madrid, Comunidad de" },
  { code: "14", name: "Región de Murcia", cod: "EDES110", ine: "Murcia, Región de" },
  { code: "15", name: "Navarra", cod: "EDES109", ine: "Navarra, Comunidad Foral de" },
  { code: "16", name: "País Vasco", cod: "EDES108", ine: "País Vasco" },
  { code: "17", name: "La Rioja", cod: "EDES107", ine: "Rioja, La" },
  { code: "18", name: "Ceuta", cod: "EDES106", ine: "Ceuta" },
  { code: "19", name: "Melilla", cod: "EDES124", ine: "Melilla" },
];

/** The two years with the most deaths by covid: they would make any other week look low. */
export const EXCLUDED_YEARS = [2020, 2021];
/** How many earlier years a week is compared with. */
export const REFERENCE_COUNT = 5;

/** The years that a week of `year` is compared with, oldest first: 2026 → 2019, 2022, 2023, 2024 and 2025. */
export function referenceYears(year: number): number[] {
  const years: number[] = [];
  for (let y = year - 1; years.length < REFERENCE_COUNT; y--) if (!EXCLUDED_YEARS.includes(y)) years.unshift(y);
  return years;
}

/**
 * The last weeks of each publication, still without all their deaths. From the one of November
 * 2026 to the one of December, the last week rose by 2.8 % and the one before by 1.1 %; the
 * others, by less than 0.3 %. They are drawn apart and never make the headline.
 */
export const UNSETTLED_WEEKS = 2;

/** How many weeks the ISO year has: 53 if it starts or ends on a Thursday; if not, 52. */
export function weeksIn(year: number): number {
  const weekday = (month: number, day: number) => new Date(Date.UTC(year, month, day)).getUTCDay();
  return weekday(0, 1) === 4 || weekday(11, 31) === 4 ? 53 : 52;
}

/** «2026-W49». */
export const weekCode = (year: number, week: number) => `${year}-W${String(week).padStart(2, "0")}`;

/** «2026-W49» → 2026 and 49. */
export function parseWeek(code: string): { year: number; week: number } {
  const match = code.match(/^(\d{4})-W(\d{2})$/);
  if (!match) throw new Error(`semana rara: ${code}`);
  return { year: Number(match[1]), week: Number(match[2]) };
}

/** Its Monday and its Sunday, as ISO dates. Week 1 is the one with the 4th of January. */
export function weekDates(code: string): { start: string; end: string } {
  const { year, week } = parseWeek(code);
  const fourth = new Date(Date.UTC(year, 0, 4));
  const monday = Date.UTC(year, 0, 4 - ((fourth.getUTCDay() + 6) % 7) + (week - 1) * 7);
  const iso = (time: number) => new Date(time).toISOString().slice(0, 10);
  return { start: iso(monday), end: iso(monday + 6 * 86_400_000) };
}

/**
 * The same week in another year. Only some years have a week 53, around New Year's Eve: in the
 * rest, those dates are the ones of the first week of the following year.
 */
export function sameWeekIn(year: number, week: number): string {
  return week <= weeksIn(year) ? weekCode(year, week) : weekCode(year + 1, 1);
}
