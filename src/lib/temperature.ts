import type { TemperaturePlace, WeeklyTemperature } from "./api/temperatura";
import { weekText } from "./hidraulica";
import { CANARY_PROJECTION as CANARY, project, roundDot } from "./spainMap";

/** How a week compares with the usual temperature of those dates (OD-50). */
export type TemperatureClass = "much-colder" | "colder" | "normal" | "warmer" | "much-warmer";

export const TEMPERATURE_CLASSES: { key: TemperatureClass; label: string; color: string }[] = [
  { key: "much-colder", label: "Mucho más frío: 3 grados o más", color: "var(--sv-diverging-1)" },
  { key: "colder", label: "Más frío de lo normal", color: "var(--sv-diverging-2)" },
  { key: "normal", label: "Lo normal", color: "var(--sv-surface)" },
  { key: "warmer", label: "Más calor de lo normal", color: "var(--sv-diverging-4)" },
  { key: "much-warmer", label: "Mucho más calor: 3 grados o más", color: "var(--sv-diverging-5)" },
];

/** Degrees above (positive) or below the usual, to one decimal; null without data. */
export function difference({ temp, normal }: Pick<TemperaturePlace, "temp" | "normal">): number | null {
  if (temp === null || normal === null) return null;
  return Math.round((temp - normal) * 10) / 10;
}

export function temperatureClass(place: Pick<TemperaturePlace, "temp" | "normal">): TemperatureClass | null {
  const d = difference(place);
  if (d === null) return null;
  // Less than a degree is the same week: a week moves more than that from one year to the next.
  if (Math.abs(d) < 1) return "normal";
  if (d <= -3) return "much-colder";
  if (d < 0) return "colder";
  return d >= 3 ? "much-warmer" : "warmer";
}

export const temperatureColor = (place: Pick<TemperaturePlace, "temp" | "normal">) =>
  TEMPERATURE_CLASSES.find((c) => c.key === temperatureClass(place))?.color ?? "var(--neighbour)";

const oneDecimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "7,4 °C". */
export const formatTemp = (degrees: number) => `${oneDecimal.format(degrees)} °C`;

/** "1,5 grados", "1 grado". */
export function formatDegrees(degrees: number): string {
  const abs = Math.abs(degrees);
  return abs === 1 ? "1 grado" : `${oneDecimal.format(abs).replace(/,0$/, "")} grados`;
}

/** "+1,5", "−0,4", "0": the difference in a table. */
export function formatDifference(d: number): string {
  if (d === 0) return "0";
  return `${d > 0 ? "+" : "−"}${oneDecimal.format(Math.abs(d))}`;
}

/** "1,5 grados más de lo normal en estas fechas (6,2 °C).", in a sentence that follows the temperature. */
export function compareTemperature(place: Pick<TemperaturePlace, "temp" | "normal">): string {
  const d = difference(place);
  if (d === null || place.normal === null) return "No hay dato suficiente esta semana.";
  const usual = formatTemp(place.normal);
  if (temperatureClass(place) === "normal") {
    return d === 0 ? `Es justo lo normal en estas fechas.` : `Está cerca de lo normal en estas fechas: ${usual}.`;
  }
  return `${Math.abs(d) === 1 ? "Es" : "Son"} ${formatDegrees(d)} ${d > 0 ? "más" : "menos"} de lo normal en estas fechas, que es ${usual}.`;
}

/** "1,5 grados menos de lo normal (4,6 °C)": short, for a list of places. */
export function shortComparison(place: Pick<TemperaturePlace, "temp" | "normal">): string {
  const d = difference(place);
  if (d === null || place.normal === null) return "sin dato suficiente";
  const usual = `(${formatTemp(place.normal)})`;
  if (temperatureClass(place) === "normal") return `cerca de lo normal ${usual}`;
  return `${formatDegrees(d)} ${d > 0 ? "más" : "menos"} de lo normal ${usual}`;
}

/** "del 8 al 14 de diciembre". */
export const temperatureWeek = (data: Pick<WeeklyTemperature, "from" | "to">) => weekText(data.from, data.to);

/** "Del 8 al 14 de diciembre, la temperatura media en Madrid fue de 7,4 °C." */
export function placeSentence(data: Pick<WeeklyTemperature, "from" | "to">, place: TemperaturePlace): string | null {
  if (place.temp === null) return null;
  const week = temperatureWeek(data);
  return `${week.charAt(0).toUpperCase()}${week.slice(1)}, la temperatura media en ${place.name} fue de ${formatTemp(place.temp)}.`;
}

/** The places of a basin of the bulletin, or of an island, Ceuta or Melilla, with data. */
export const placesOfBasin = (data: WeeklyTemperature, basin: string) =>
  data.places.filter((p) => p.basin === basin && p.temp !== null);

/** The map of the home page with this layer. */
export const TEMPERATURE_MAP_PATH = "/?capa=temperatura";

/** How many places were warmer and colder than usual, out of those with data. */
export function countClasses(data: WeeklyTemperature) {
  const classes = data.places.map(temperatureClass).filter((c) => c !== null);
  return {
    total: classes.length,
    warmer: classes.filter((c) => c === "warmer" || c === "much-warmer").length,
    colder: classes.filter((c) => c === "colder" || c === "much-colder").length,
  };
}

const isCanary = (lon: number) => lon < -12;

export interface TemperatureDot {
  place: TemperaturePlace;
  x: number;
  y: number;
  radius: number;
}

/** The same size for all: what tells them apart is the colour. Canary places go to the inset. */
const RADIUS = 5;

/** A circle for each place; the Canary ones in the inset whose origin is given. */
export function temperatureDots(places: TemperaturePlace[], inset: { x: number; y: number }): TemperatureDot[] {
  return places.map((place) => {
    const { lon, lat } = place;
    const at = isCanary(lon)
      ? { x: inset.x + (lon - CANARY.lon0) * CANARY.kx, y: inset.y + (CANARY.lat0 - lat) * CANARY.ky }
      : project(place);
    return roundDot({ place, ...at, radius: RADIUS });
  });
}
