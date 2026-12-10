import { getJson } from "./client";

/** Unemployment rate by province, refreshed by CI (scripts/actualizar-indicadores.mjs). */
export interface UnemploymentMap {
  /** `2026-Q3`. */
  period: string;
  spain: number;
  /** Keyed by INE province code. */
  rates: Record<string, number>;
}

export function getUnemploymentMap(signal?: AbortSignal): Promise<UnemploymentMap> {
  return getJson("/data/paro-provincias.json", signal);
}
