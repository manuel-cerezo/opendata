import type { Earthquake, EarthquakeData, EarthquakeWindow, EarthquakeWindowDays } from "./api/terremotos";
import { isInCanary } from "./api/terremotos";
import { CANARY_PROJECTION as CANARY, project, roundDot } from "./spainMap";
import { STALE_AFTER_MS } from "../../scripts/terremotos.mjs";

/** From the smallest to the largest: the legend lists them in this order. */
export type QuakeClass = "minor" | "light" | "moderate" | "strong" | "unknown";

export const QUAKE_CLASSES: { key: QuakeClass; label: string; color: string }[] = [
  { key: "minor", label: "Menos de 2", color: "var(--quake-1)" },
  { key: "light", label: "De 2 a 2,9", color: "var(--quake-2)" },
  { key: "moderate", label: "De 3 a 3,9", color: "var(--quake-3)" },
  { key: "strong", label: "4 o más", color: "var(--quake-4)" },
];

export const UNKNOWN_COLOR = "var(--neighbour)";

export function quakeClass(magnitude: number | null): QuakeClass {
  if (magnitude === null) return "unknown";
  if (magnitude < 2) return "minor";
  if (magnitude < 3) return "light";
  if (magnitude < 4) return "moderate";
  return "strong";
}

export const quakeColor = (magnitude: number | null) =>
  QUAKE_CLASSES.find((c) => c.key === quakeClass(magnitude))?.color ?? UNKNOWN_COLOR;

/** Circle radius grows with magnitude, which is a logarithmic scale. */
export const quakeRadius = (magnitude: number | null) =>
  magnitude === null ? 1.4 : 1.4 + 1.15 * Math.max(0, Math.min(magnitude, 8));

export interface QuakeDot {
  earthquake: Earthquake;
  x: number;
  y: number;
  radius: number;
}

/** Canary events go to the inset; the rest are projected on the peninsula map. */
export function earthquakeDots(earthquakes: Earthquake[], inset: { x: number; y: number }): QuakeDot[] {
  return earthquakes
    .flatMap((earthquake) => {
      const { lon, lat } = earthquake;
      if (!Number.isFinite(lon) || !Number.isFinite(lat)) return [];
      const at = isInCanary(lon, lat)
        ? { x: inset.x + (lon - CANARY.lon0) * CANARY.kx, y: inset.y + (CANARY.lat0 - lat) * CANARY.ky }
        : project({ lon, lat });
      return [roundDot({ earthquake, ...at, radius: quakeRadius(earthquake.magnitude) })];
    })
    .sort((a, b) => b.radius - a.radius);
}

export function availableWindows(windows: EarthquakeData["windows"]): EarthquakeWindowDays[] {
  return ([3, 10, 30] as EarthquakeWindowDays[]).filter((days) => windows[days] !== undefined);
}

/** The chosen window, or the first one the source still covers. */
export function resolveWindow(
  windows: EarthquakeData["windows"],
  requested: EarthquakeWindowDays,
): EarthquakeWindowDays | null {
  if (windows[requested]) return requested;
  return availableWindows(windows)[0] ?? null;
}

export function windowOf(data: EarthquakeData, days: EarthquakeWindowDays | null): EarthquakeWindow | null {
  if (days === null) return null;
  return data.windows[days] ?? null;
}

/** ISO date and time in UTC, explicit because the IGN also sends a local time with errors. */
export function formatQuakeTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())} UTC`;
}

const oneDecimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const depthFormat = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

export const formatMagnitude = (magnitude: number | null) => (magnitude === null ? "sin dato" : oneDecimal.format(magnitude));

export const formatDepth = (depthKm: number | null) => (depthKm === null ? "sin dato" : `${depthFormat.format(depthKm)} km`);

/** Real source update time when the IGN sends Last-Modified; download time otherwise, never passed off as source time. */
export function updatedLabel(data: Pick<EarthquakeData, "updated" | "updatedFrom">): string {
  const time = formatQuakeTime(data.updated);
  return data.updatedFrom === "ign"
    ? `Actualizado por el IGN el ${time}`
    : `Descargado el ${time} (el IGN no indica la hora de actualización)`;
}

/** The source is updated every few minutes; older than this means something is off. */
export function isDataStale(updated: string, now = Date.now()): boolean {
  const time = Date.parse(updated);
  return Number.isNaN(time) || now - time > STALE_AFTER_MS;
}

export const isFutureUpdate = (updated: string, now = Date.now()): boolean => Date.parse(updated) > now + 5 * 60 * 1000;

/** Short sentence for the largest event of the window, or null if there is none. */
export function largestQuake(earthquakes: Earthquake[]): Earthquake | null {
  let largest: Earthquake | null = null;
  for (const earthquake of earthquakes) {
    if (earthquake.magnitude === null) continue;
    if (!largest || earthquake.magnitude > (largest.magnitude ?? -Infinity)) largest = earthquake;
  }
  return largest;
}
