import { getJson } from "./client";

/** One value per year of `years`, in hm³; null when the report has no figure (never a zero). */
export interface IslandSupply {
  /** The PDF of the island. */
  sheet: string;
  desalinated: (number | null)[];
  reclaimed: (number | null)[];
}

/** A borehole where the level of the groundwater is measured, once per year of the report. */
export interface LevelPoint {
  code: string;
  name: string;
  /** Height of the ground, in metres above sea level. */
  ground: number;
  /** Height of the water, in metres above sea level, per year of `years`; null when the report has no figure. */
  values: (number | null)[];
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
  /** Of the supplied water. */
  unit: "hm³";
  levelUnit: "metros sobre el nivel del mar";
  /** Hydrological years, from October to September: "2022-23". */
  years: string[];
  /** By the slug of the island. */
  islands: Record<string, IslandSupply>;
  /** By the slug of the island: only Tenerife has enough measurements (OD-44). */
  levels: Record<string, LevelPoint[]>;
}

export function getCanaryWater(signal?: AbortSignal): Promise<CanaryWater> {
  return getJson("/data/agua-canarias.json", signal);
}
