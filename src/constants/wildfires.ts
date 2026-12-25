// Las semanas de la superficie quemada (OD-58), según EFFIS. Lo usan la página /incendios y
// scripts/actualizar-incendios.mjs, así que no importa nada.

/** The first year of the statistics of EFFIS. */
export const FIRST_YEAR = 2006;

/**
 * Weeks of EFFIS in a year. They don't go from Monday to Sunday: the first is always the 1st to the 7th
 * of January. The last one ends on the 30th of December (the 29th in a leap year), and what burns after
 * it only counts in the total of the year.
 */
export const YEAR_WEEKS = 52;

const isoDay = (year: number, day: number) => new Date(Date.UTC(year, 0, day)).toISOString().slice(0, 10);

/** The first and last day of a week, from 1 to 52. */
export const weekDates = (year: number, week: number) => ({ start: isoDay(year, 7 * week - 6), end: isoDay(year, 7 * week) });
