import type { Airport } from "./api/aeropuertos";
import { CANARY_PROJECTION as CANARY, project, roundDot } from "./spainMap";

/** How the passengers of a month compare with the same month a year earlier. */
export type ChangeClass = "much" | "more" | "same" | "less" | "muchLess";

/** From more to fewer passengers, as the legend lists them. */
export const CHANGE_CLASSES: { key: ChangeClass; label: string; color: string }[] = [
  { key: "much", label: "Un 10 % más o más", color: "var(--water-line)" },
  { key: "more", label: "Del 1 % a menos del 10 % más", color: "var(--water)" },
  { key: "same", label: "Cambia menos del 1 %", color: "var(--sv-surface)" },
  { key: "less", label: "Del 1 % a menos del 10 % menos", color: "var(--sv-diverging-4)" },
  { key: "muchLess", label: "Un 10 % menos o más", color: "var(--sv-diverging-5)" },
];

/** Airports without a figure a year earlier. */
export const NO_CHANGE_COLOR = "var(--neighbour)";

export function changeClass(change: number | null): ChangeClass | null {
  if (change === null) return null;
  if (Math.abs(change) < 1) return "same";
  if (change >= 10) return "much";
  if (change > 0) return "more";
  return change <= -10 ? "muchLess" : "less";
}

export const changeColor = (change: number | null) =>
  CHANGE_CLASSES.find((c) => c.key === changeClass(change))?.color ?? NO_CHANGE_COLOR;

const monthFormat = new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-06" → "junio de 2026". */
export const formatMonth = (month: string) => monthFormat.format(new Date(`${month}-01T00:00:00Z`));

const oneDecimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1, minimumFractionDigits: 1 });
const whole = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

/** Rounded, for sentences: "6,1 millones", "928.000", "48.500". */
export function formatPassengers(passengers: number): string {
  if (passengers >= 999_500) return `${oneDecimal.format(passengers / 1_000_000)} millones`;
  const step = passengers >= 100_000 ? 1000 : 100;
  return whole.format(Math.round(passengers / step) * step);
}

/** "+4,4 %", "−6,2 %", "+191 %": one decimal only under 10 %. */
export function formatChange(change: number): string {
  const size = Math.abs(change);
  const text = size < 10 ? oneDecimal.format(size) : whole.format(size);
  if (text === "0,0") return "0 %";
  return `${change > 0 ? "+" : "−"}${text} %`;
}

/** "Un 4,4 % más que en junio de 2025, cuando fueron 5,8 millones." */
export function compareText({ change, previous }: Pick<Airport, "change" | "previous">, previousMonth: string): string {
  const when = `en ${formatMonth(previousMonth)}`;
  if (change === null || previous === null) return `No hay dato de ${formatMonth(previousMonth)} para comparar.`;
  const before = `cuando fueron ${formatPassengers(previous)}`;
  if (changeClass(change) === "same") return `Casi los mismos que ${when}, ${before}.`;
  if (change >= 100) {
    const times = Math.round(1 + change / 100);
    const amount = times === 2 ? "El doble" : times === 3 ? "El triple" : `Unas ${times} veces los`;
    return `${amount} que ${when}, ${before}.`;
  }
  return `Un ${formatChange(change).slice(1)} ${change > 0 ? "más" : "menos"} que ${when}, ${before}.`;
}

/** The Canary airports, about 1.000 km to the south-west, go to the inset. */
const isCanary = (lon: number) => lon < -12;

export interface AirportDot {
  airport: Airport;
  x: number;
  y: number;
  radius: number;
}

/** Madrid-Barajas, with some six million passengers a month, gets a radius of about 17. */
const SCALE = 0.0068;
/** Hit testing adds room around small circles without distorting their areas. */
export const airportRadius = (passengers: number) => Math.sqrt(passengers) * SCALE;

/**
 * Circles whose areas follow the passengers, the largest first so that small
 * ones end up on top. Canary airports go to the inset whose origin is given;
 * those without coordinates stay in the table only.
 */
export function airportDots(airports: Airport[], inset: { x: number; y: number }): AirportDot[] {
  return airports
    .flatMap((airport) => {
      const { lon, lat } = airport;
      if (lon === null || lat === null) return [];
      const at = isCanary(lon)
        ? { x: inset.x + (lon - CANARY.lon0) * CANARY.kx, y: inset.y + (CANARY.lat0 - lat) * CANARY.ky }
        : project({ lon, lat });
      return [roundDot({ airport, ...at, radius: airportRadius(airport.passengers) })];
    })
    .sort((a, b) => b.radius - a.radius);
}
