import type { RainFigure, RainYear, RainYearStation } from "./api/rainYear";
import { ofBasin } from "./embalses";
import type { IslandZone } from "./islands";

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
  return rainOfZone(data, zoneOfBasin(basin));
}

export const rainOfZone = (data: RainYear, zone: string) => data.zones.find((z) => z.zone === zone);

/**
 * Zone of the rain bulletin for the page of an island, Ceuta or Melilla. The
 * bulletin keeps the Canary Islands together. They are never in the figure of
 * the mainland.
 */
export const zoneOfIsland = (zone: IslandZone) => (zone.group === "canarias" ? "Islas Canarias" : zone.name);

/** "en Canarias", "en las Islas Baleares", "en Ceuta". */
export const rainWhereIsland = (zone: IslandZone) =>
  zone.group === "canarias" ? "en Canarias" : `en ${zone.of.replace(/^de /, "")}`;

/** Gauges used in a zone's figure, with both rain and a historical mean. */
export const stationsOfZone = (data: RainYear, zone: string): RainYearStation[] =>
  data.stations.filter((s) => s.zone === zone && s.rain !== null && s.normal !== null);

const hasFigure = (s: RainYearStation) => s.rain !== null && s.normal !== null;

/** "Santa Cruz de Tenerife y Fuerteventura (aeropuerto)". */
const listOf = (names: string[]) => (names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : names[0]);

/** "Es la media de Palma de Mallorca y Mahón (aeropuerto).", "Es la estación de Ceuta." */
export function stationsText(data: RainYear, zone: string): string {
  const names = stationsOfZone(data, zone).map((s) => s.name);
  if (!names.length) return "";
  return names.length > 1 ? `Es la media de ${listOf(names)}.` : `Es la estación de ${names[0]}.`;
}

/** Whole name as a word: "La Palma" is not in "Las Palmas de Gran Canaria". */
const hasName = (text: string, name: string) =>
  new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^\\p{L}]|$)`, "u").test(text);

/**
 * The gauge of a Canary Island, found by the island in its name: "Santa Cruz
 * de Tenerife", "Las Palmas de Gran Canaria (aeropuerto)", "Lanzarote
 * (aeropuerto)". None when the bulletin has none, or more than one.
 */
export function stationOfIsland(data: RainYear, island: IslandZone): RainYearStation | undefined {
  if (island.group !== "canarias") return undefined;
  const found = data.stations.filter((s) => s.zone === zoneOfIsland(island) && hasName(s.name, island.name));
  return found.length === 1 ? found[0] : undefined;
}

const AIRPORT = /\s*\(aeropuerto\)$/;

/** "Santa Cruz de Tenerife", "el aeropuerto de Lanzarote". */
export const stationPlace = (name: string) => (AIRPORT.test(name) ? `el aeropuerto de ${name.replace(AIRPORT, "")}` : name);

/** What an island page shows: its own gauge when it has one, otherwise its zone. */
export interface IslandRain {
  figure: RainFigure;
  /** "en Santa Cruz de Tenerife", "en Canarias". */
  where: string;
  /** Right after the figure: what it stands for, and what it does not. */
  caveat: string | null;
  /** The figure of all the Canary Islands, when the main one is a single island. */
  context: string | null;
  /** Gauges in the note at the bottom. */
  stationsNote: string;
  /** Gauges behind the usual, for its reference years. */
  stations: RainYearStation[];
}

/**
 * Rain for the page of an island, Ceuta or Melilla. Tenerife, Gran Canaria,
 * Fuerteventura and Lanzarote show their own gauge, at the coast or an airport,
 * with the Canary figure as context. La Palma, La Gomera and El Hierro have no
 * gauge in the bulletin and show the Canary figure, saying so.
 */
export function islandRain(data: RainYear, island: IslandZone): IslandRain | null {
  const zone = zoneOfIsland(island);
  const figure = rainOfZone(data, zone);
  const stations = stationsOfZone(data, zone);
  const ofZone = figure?.rain != null && figure.normal != null ? figure : undefined;
  if (island.group !== "canarias") {
    if (!ofZone) return null;
    return { figure: ofZone, where: rainWhereIsland(island), caveat: null, context: null, stationsNote: stationsText(data, zone), stations };
  }

  const own = stationOfIsland(data, island);
  const canary = `La media de Canarias es la de ${listOf(stations.map((s) => s.name))}.`;
  if (own && hasFigure(own)) {
    const place = stationPlace(own.name);
    const airport = place !== own.name;
    return {
      figure: { rain: own.rain, normal: own.normal, stations: 1, of: 1 },
      where: `en ${place}`,
      caveat: `Es una estación ${airport ? "de aeropuerto, junto a la costa" : "de costa"}: no representa lo que llueve en el interior de la isla ni en las cumbres, donde suele llover más.`,
      context: ofZone
        ? `En el conjunto de Canarias han caído ${formatLitres(ofZone.rain!)}, ${comparedWithNormal(ofZone.rain!, ofZone.normal!)} (${formatLitres(ofZone.normal!)}).`
        : null,
      stationsNote: `Es la estación de ${own.name}.${ofZone ? ` ${canary}` : ""}`,
      stations: [own],
    };
  }

  if (!ofZone) return null;
  const why = own
    ? `La estación de ${island.name}, la de ${stationPlace(own.name)}, no tiene datos completos este año`
    : `${island.name} no tiene estación en el boletín`;
  return {
    figure: ofZone,
    where: rainWhereIsland(island),
    caveat: `${why}, así que la cifra es la media de Canarias. Son estaciones de costa y de aeropuerto de otras islas: no representan lo que llueve en ${island.name}.`,
    context: null,
    stationsNote: stationsText(data, zone),
    stations,
  };
}

/**
 * Count the complete reference years without implying that each station has
 * records since the beginning of the bulletin (Ceuta has fewer, for example).
 */
export function normalYearsText(data: RainYear, stations: RainYearStation[]): string {
  if (!stations.length) return `en los años anteriores, desde ${data.since}`;
  const years = stations.map((s) => s.years);
  const min = Math.min(...years);
  const max = Math.max(...years);
  return min === max
    ? `en los ${min} años anteriores con datos completos`
    : `en los años anteriores con datos completos (entre ${min} y ${max} por estación)`;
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
