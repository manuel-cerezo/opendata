import type { RainFigure, RainYear } from "./api/rainYear";
import { ofBasin } from "./embalses";

/**
 * Zone of the rain bulletin for each reservoir basin with another name. The
 * bulletin keeps the two Cantabrian basins together, and the three Atlantic
 * basins of Andalusia too.
 */
const ZONES: Record<string, string> = {
  "Miño-Sil": "Miño - Sil",
  "Cantábrico Occidental": "Cantábrico",
  "Cantábrico Oriental": "Cantábrico",
  "Guadalete-Barbate": "Cuenca Atlántica Andaluza",
  "Tinto, Odiel y Piedras": "Cuenca Atlántica Andaluza",
};

export const zoneOfBasin = (basin: string) => ZONES[basin] ?? basin;

/** Zones of the bulletin that hold more than one basin. */
const isShared = (zone: string) => Object.values(ZONES).filter((z) => z === zone).length > 1;

/** "en la península", "en la cuenca del Duero", "en el Cantábrico" (for both of its basins). */
export function rainWhere(basin?: string): string {
  if (!basin) return "en la península";
  const zone = zoneOfBasin(basin);
  const name = isShared(zone) ? zone : basin;
  if (/^Cuencas? |^Galicia/.test(name)) return `en ${ofBasin(name).replace(/^de /, "")}`;
  return isShared(zone) ? `en el ${name}` : `en la cuenca del ${name}`;
}

export function rainOfBasin(data: RainYear, basin: string) {
  const zone = zoneOfBasin(basin);
  return data.zones.find((z) => z.zone === zone);
}

const oneDecimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });
const whole = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

/** "174 l/m²", "6,5 l/m²". */
export function formatLitres(value: number): string {
  return `${(value < 10 ? oneDecimal : whole).format(value)} l/m²`;
}

/** "Desde el 1 de octubre", with the year only when it is not this one. */
export function sinceText({ start, date }: Pick<RainYear, "start" | "date">): string {
  const year = start.slice(0, 4);
  return date.startsWith(year) ? "Desde el 1 de octubre" : `Desde el 1 de octubre de ${year}`;
}

/** "un 20 % menos de lo normal", "el doble de lo normal"… */
export function comparedWithNormal(rain: number, normal: number): string {
  if (normal <= 0) return rain > 0 ? "más de lo normal" : "lo normal";
  const ratio = rain / normal;
  if (ratio >= 1.95) {
    const times = Math.round(ratio);
    return times === 2 ? "el doble de lo normal" : times === 3 ? "el triple de lo normal" : `unas ${times} veces lo normal`;
  }
  const percent = Math.round((ratio - 1) * 100);
  if (Math.abs(percent) < 3) return "lo normal";
  return `un ${Math.abs(percent)} % ${percent > 0 ? "más" : "menos"} de lo normal`;
}

/**
 * "Desde el 1 de octubre han caído 174 l/m² en la península, un 6 % más de lo
 * normal para estas fechas (164 l/m²)." Null when there is no figure.
 */
export function rainYearText(data: RainYear, figure: RainFigure | undefined, where: string): string | null {
  if (!figure || figure.rain === null || figure.normal === null) return null;
  const { rain, normal } = figure;
  if (rain === 0) return `${sinceText(data)} no ha llovido ${where}, y en estas fechas suelen caer ${formatLitres(normal)}.`;
  return `${sinceText(data)} han caído ${formatLitres(rain)} ${where}, ${comparedWithNormal(rain, normal)} para estas fechas (${formatLitres(normal)}).`;
}
