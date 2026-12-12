import { getJson } from "./client";

/** One gauging station of the weekly bulletin of the MITECO. */
export interface RiverStation {
  id: number;
  river: string;
  /** Where the station is, without repeating the river. */
  place: string;
  /** Basin, as the bulletin names it. */
  zone: string;
  lon: number;
  lat: number;
  /** Cubic metres per second in the last bulletin, or null when the station gave no data. */
  flow: number | null;
  /** Median of the same dates in earlier years, or null when there are too few. */
  normal: number | null;
  /**
   * The dam right above the station, when there is one: then it measures what
   * the reservoir releases, not what the river brings.
   */
  dam: string | null;
}

/** Flow of the rivers in the last bulletin, refreshed by CI (scripts/actualizar-rios.mjs). */
export interface RiverFlow {
  /** ISO date of the bulletin. */
  date: string;
  /** First year in the reference. */
  since: number;
  stations: RiverStation[];
}

export function getRiverFlow(signal?: AbortSignal): Promise<RiverFlow> {
  return getJson("/data/rios.json", signal);
}
