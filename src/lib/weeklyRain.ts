import type { RainStation } from "./api/pluviometros";
import { project } from "./spainMap";

/** How a week compares with the usual rain of those dates. */
export type RainClass = "less" | "normal" | "more" | "much";

export const RAIN_CLASSES: { key: RainClass; label: string; color: string }[] = [
  { key: "less", label: "Menos de lo normal", color: "var(--ramp-3)" },
  { key: "normal", label: "Lo normal", color: "var(--surface)" },
  { key: "more", label: "Más de lo normal", color: "var(--water)" },
  { key: "much", label: "El triple o más", color: "var(--water-line)" },
];

export function rainClass({ rain, normal }: Pick<RainStation, "rain" | "normal">): RainClass | null {
  if (normal === null) return null;
  // A litre more or less is the same week, however dry those dates usually are.
  if (Math.abs(rain - normal) < 1) return "normal";
  const ratio = rain / Math.max(normal, 1);
  if (ratio < 0.67) return "less";
  if (ratio <= 1.5) return "normal";
  return ratio < 3 ? "more" : "much";
}

export const rainColor = (station: RainStation) =>
  RAIN_CLASSES.find((c) => c.key === rainClass(station))?.color ?? "var(--neighbour)";

const oneDecimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

/** One decimal only where it matters: 5,8 mm but 65 mm. */
export function formatMm(mm: number): string {
  return `${(mm < 10 ? oneDecimal : whole).format(mm)} mm`;
}

/** "El doble de lo normal", in a sentence that follows the amount of the week. */
export function compareRain(station: Pick<RainStation, "rain" | "normal">): string {
  const { rain, normal } = station;
  if (normal === null) return "No hay bastantes años para saber qué es lo normal.";
  const usual = `en estas fechas suelen caer ${formatMm(normal)}`;
  switch (rainClass(station)) {
    case "normal":
      return `Es lo habitual: ${usual}.`;
    case "less":
      return rain === 0 ? `No ha llovido, y ${usual}.` : `Es menos de lo normal: ${usual}.`;
    default: {
      const times = Math.round(rain / Math.max(normal, 1));
      const amount = times < 2 ? "Es más de lo normal" : times === 2 ? "Es el doble de lo normal" : times === 3 ? "Es el triple de lo normal" : `Son unas ${times} veces lo normal`;
      return `${amount}: ${usual}.`;
    }
  }
}

/** The Canary inset of the map: see `canary` in scripts/generar-mapa.mjs and CanaryInset. */
const CANARY = { lon0: -18.3, lat0: 29.5, kx: 22, ky: 28 };
const isCanary = (lon: number) => lon < -12;

export interface StationDot {
  station: RainStation;
  x: number;
  y: number;
  radius: number;
}

/**
 * Circles whose areas follow the rain of the week, the largest first so that
 * small ones end up on top. Canary stations go to the inset whose origin is given.
 */
export function stationDots(stations: RainStation[], inset: { x: number; y: number }): StationDot[] {
  return stations
    .map((station) => {
      const { lon, lat } = station;
      const at = isCanary(lon)
        ? { x: inset.x + (lon - CANARY.lon0) * CANARY.kx, y: inset.y + (CANARY.lat0 - lat) * CANARY.ky }
        : project(station);
      return { station, ...at, radius: 2 + Math.sqrt(station.rain) * 0.9 };
    })
    .sort((a, b) => b.radius - a.radius);
}
