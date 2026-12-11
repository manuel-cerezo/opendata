import { getJson } from "./client";

/** Rain since 1 October somewhere, and the usual for the same dates. */
export interface RainFigure {
  /** Litres per square metre (mm), mean of the gauges with every week; null when more than half lack data. */
  rain: number | null;
  /** Mean of the same weeks in earlier years, for the same gauges. */
  normal: number | null;
  /** Gauges in the figures. */
  stations: number;
  /** Gauges of the place. */
  of: number;
}

/** Rain of the hydrological year, refreshed by CI (scripts/actualizar-lluvia-acumulada.mjs). */
export interface RainYear {
  /** ISO date of the last bulletin counted. */
  date: string;
  /** ISO date when the hydrological year began (1 October). */
  start: string;
  /** Weekly bulletins counted. */
  weeks: number;
  /** First year in the means. */
  since: number;
  /** Mainland gauges: the islands, Ceuta and Melilla go apart, as with the reservoirs. */
  peninsula: RainFigure;
  /** By zone of the bulletin (see zoneOfBasin). */
  zones: (RainFigure & { zone: string })[];
  stations: RainYearStation[];
}

/** One gauge: rain is null when a week is missing, normal when there are fewer than ten full years. */
export interface RainYearStation {
  id: number;
  name: string;
  zone: string;
  rain: number | null;
  normal: number | null;
  /** Full years in the mean. */
  years: number;
}

export function getRainYear(signal?: AbortSignal): Promise<RainYear> {
  return getJson("/data/lluvia-acumulada.json", signal);
}
