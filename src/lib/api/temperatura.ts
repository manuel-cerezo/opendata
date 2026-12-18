import { getJson } from "./client";

/** A provincial capital or an island, with the AEMET station that measures it. */
export interface TemperaturePlace {
  /** The capital, or the island when it has none. */
  name: string;
  /** INE code of the province, or null for an island without a capital. */
  code: string | null;
  /** Basin of the reservoir bulletin, or the island, Ceuta or Melilla of its page. */
  basin: string;
  /** Name of the AEMET station. */
  station: string;
  /** AEMET code of the station. */
  id: string;
  lat: number;
  lon: number;
  /** Mean temperature of the week, in °C, or null without enough days. */
  temp: number | null;
  /** The usual for the same days (normals 1991-2020), in °C. */
  normal: number | null;
}

/** Temperature of the last week with data, refreshed by CI (scripts/actualizar-temperatura.mjs). */
export interface WeeklyTemperature {
  /** First and last day of the week, ISO dates. */
  from: string;
  to: string;
  places: TemperaturePlace[];
}

export function getWeeklyTemperature(signal?: AbortSignal): Promise<WeeklyTemperature> {
  return getJson("/data/temperatura.json", signal);
}
