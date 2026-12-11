import { getJson } from "./client";

/** One rain gauge of the weekly bulletin of the MITECO. */
export interface RainStation {
  id: number;
  name: string;
  /** Basin or territory, as the bulletin names it. */
  zone: string;
  lon: number;
  lat: number;
  /** Litres per square metre (mm) in the last week. */
  rain: number;
  /** Mean of the same dates in earlier years, or null when there are too few. */
  normal: number | null;
}

/** Rain measured last week, refreshed by CI (scripts/actualizar-lluvia.mjs). */
export interface WeeklyRain {
  /** ISO date of the bulletin. */
  date: string;
  /** First year in the means. */
  since: number;
  stations: RainStation[];
}

export function getWeeklyRain(signal?: AbortSignal): Promise<WeeklyRain> {
  return getJson("/data/lluvia.json", signal);
}
