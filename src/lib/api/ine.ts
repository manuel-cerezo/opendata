import { getJson } from "./client";

/** Observation as `[period, value]`; the period is `2026-11`, `2026-Q3` or `2025`. */
export type InePoint = [period: string, value: number | null];

/** Points of every curated series, oldest first, keyed by INE series code. */
export type IneSeries = Record<string, InePoint[]>;

/**
 * Series refreshed by CI (scripts/actualizar-indicadores.mjs): the INE API sends
 * no CORS headers, so it cannot be read from the browser.
 */
export function getIneSeries(signal?: AbortSignal): Promise<IneSeries> {
  return getJson("/data/indicadores.json", signal);
}
