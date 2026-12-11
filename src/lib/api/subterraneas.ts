import { getJson } from "./client";

export type GroundwaterLevel = "bajo" | "normal" | "alto";

/** One reference piezometer of the monthly bulletin of the MITECO. */
export interface Piezometer {
  code: string;
  name: string | null;
  /** River basin district, as the Ministry names it ("Miño-Sil", "Júcar"…). */
  basin: string;
  /** Its code (ES010…), which sorts them from north-west to east. */
  basinCode: string;
  province: string | null;
  /** Groundwater body it measures. */
  aquifer: string | null;
  /** Classification of the Ministry, or null when it gave no data this month. */
  level: GroundwaterLevel | null;
  /** Against the two previous months. */
  trend: "sube" | "estable" | "baja" | null;
  /** Share of the measures of its whole series below this month's, 0–100. */
  percentile: number | null;
  /** Last month with a measure ("2026-05"). */
  lastMonth: string | null;
}

/** [month, low, normal, high, without data]: how many piezometers in each level. */
export type GroundwaterMonth = [string, number, number, number, number];

/** State of the aquifers in the last monthly update, refreshed by CI (scripts/actualizar-subterraneas.mjs). */
export interface Groundwater {
  /** Month of the measures ("2026-08"). */
  month: string;
  /** ISO date when the Ministry published them. */
  updated: string | null;
  /** First year of the series. */
  since: number;
  stations: Piezometer[];
  /** Last five years, worked out with the rule of the Ministry. */
  history: GroundwaterMonth[];
}

export function getGroundwater(signal?: AbortSignal): Promise<Groundwater> {
  return getJson("/data/subterraneas.json", signal);
}
