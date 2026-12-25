import { getJson } from "./client";

/** One value per year of `years`, in hm³; null when the report has no figure (never a zero). */
export interface IslandSupply {
  /** The PDF of the island. */
  sheet: string;
  desalinated: (number | null)[];
  reclaimed: (number | null)[];
}

/** Desalinated and reclaimed water supplied in each Canary island (scripts/actualizar-agua-canarias.mjs). */
export interface CanaryWater {
  source: string;
  url: string;
  /** Year of the report: its last figures are of the hydrological year that ends in it. */
  report: number;
  /** The Ministry publishes it as "avance" until the Consejo Nacional del Agua sees it. */
  draft: boolean;
  /** When the sheets were uploaded, as YYYY-MM-DD. */
  updated: string;
  unit: "hm³";
  /** Hydrological years, from October to September: "2022-23". */
  years: string[];
  /** By the slug of the island. */
  islands: Record<string, IslandSupply>;
}

export function getCanaryWater(signal?: AbortSignal): Promise<CanaryWater> {
  return getJson("/data/agua-canarias.json", signal);
}
