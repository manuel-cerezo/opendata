import { PROVINCES } from "@/constants/provinces";

// The unemployment layer of the map, shared by the map and its table.

const rateFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "10,2", without the sign of percent. */
export const formatRate = (rate: number) => rateFmt.format(rate);

export const provinceName = new Map(PROVINCES.map((p) => [p.code, p.name]));

/** Below this, in points, a province is at the average. */
const SAME = 0.05;

export function compareRate(points: number): string {
  if (Math.abs(points) < SAME) return "Es igual que la media.";
  return `Son ${rateFmt.format(Math.abs(points))} puntos ${points > 0 ? "más" : "menos"} que la media.`;
}

/** "+2,3 puntos", "−1,0 puntos" or "igual", against the average of Spain. */
export function formatPoints(points: number): string {
  if (Math.abs(points) < SAME) return "igual";
  return `${points > 0 ? "+" : "−"}${rateFmt.format(Math.abs(points))} puntos`;
}

// Registered unemployment, from the SEPE, every month (OD-49).

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "2026-11" → "noviembre". */
export const monthName = (month: string) => MONTHS[Number(month.slice(5, 7)) - 1] ?? month;

/** "2026-11" → "noviembre de 2026". */
export const monthAndYear = (month: string) => `${monthName(month)} de ${month.slice(0, 4)}`;

const peopleFmt = new Intl.NumberFormat("es-ES");
const millionsFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const percentFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * A number of people, rounded: the SEPE hides the towns with fewer than five, so the last
 * figures are not exact. "2,42 millones", "251.000", "40.500", "3010", "40".
 */
export function formatPeople(count: number): string {
  const abs = Math.abs(count);
  if (abs >= 1_000_000) return `${millionsFmt.format(count / 1_000_000)} millones`;
  const step = abs >= 100_000 ? 1000 : abs >= 10_000 ? 100 : abs >= 100 ? 10 : 1;
  return peopleFmt.format(Math.round(count / step) * step);
}

/** "+1,3 %" or "−0,4 %". */
export function formatChange(percent: number): string {
  const text = percentFmt.format(Math.abs(percent));
  if (text === "0,0") return "0,0 %";
  return `${percent > 0 ? "+" : "−"}${text} %`;
}

export interface RegisteredFigures {
  month: string;
  count: number;
  /** The month before and the same month a year earlier. */
  previousMonth: string;
  monthChange: number;
  monthPercent: number;
  yearChange: number;
  yearPercent: number;
}

/** The last month of a series, with its changes; null if it doesn't go back a year. */
export function registeredFigures(months: string[], series: number[] | undefined): RegisteredFigures | null {
  const n = months.length;
  if (!series || n < 13 || series.length !== n) return null;
  const [count, before, yearAgo] = [series[n - 1], series[n - 2], series[n - 13]];
  return {
    month: months[n - 1],
    count,
    previousMonth: months[n - 2],
    monthChange: count - before,
    monthPercent: (count / before - 1) * 100,
    yearChange: count - yearAgo,
    yearPercent: (count / yearAgo - 1) * 100,
  };
}

/** "706 menos que en octubre (−1,7 %)". */
export function changeText(change: number, percent: number, against: string): string {
  if (formatChange(percent) === "0,0 %") return `casi los mismos que ${against}`;
  return `${formatPeople(Math.abs(change))} ${change > 0 ? "más" : "menos"} que ${against} (${formatChange(percent)})`;
}

/** Lower bound of each tint but the first, by the change against a year earlier, in percent. */
export const YEAR_RAMP = [-8, -3, 3, 8];

/** 1 when it falls the most, 5 when it grows the most. */
export const yearRampClass = (percent: number) => 1 + YEAR_RAMP.filter((from) => percent >= from).length;

/**
 * The same for the affiliates to the Seguridad Social (OD-55): they grow almost everywhere, between
 * 0,5 and 6 % a year in 2026, so the tints split the rises.
 */
export const AFFILIATES_RAMP = [1.5, 2.5, 3.5, 4.5];

/** 1 when they grow the least (or fall), 5 when they grow the most. */
export const affiliatesRampClass = (percent: number) => 1 + AFFILIATES_RAMP.filter((from) => percent >= from).length;
