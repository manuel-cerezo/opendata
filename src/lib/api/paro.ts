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

/** Registered unemployment of every month, by province, refreshed by CI (scripts/actualizar-paro-registrado.mjs). */
export interface RegisteredUnemployment {
  source: { name: string; author: string; url: string };
  /** When the SEPE last changed its file: `2026-12-09`. */
  updated: string;
  /** `2026-11`, oldest first; the same length as every series. */
  months: string[];
  spain: number[];
  /** Keyed by INE province code. */
  provinces: Record<string, number[]>;
}

export function getRegisteredUnemployment(signal?: AbortSignal): Promise<RegisteredUnemployment> {
  return getJson("/data/paro-registrado.json", signal);
}
