import { getJson } from "./client";
import type { IneSeries } from "./ine";

/**
 * The Euríbor and the average rate of new mortgages, month by month since 1999,
 * keyed by series code of the Banco de España, as in indicadores.json. Refreshed
 * by CI (scripts/actualizar-hipotecas.mjs).
 */
export type MortgageSeries = IneSeries;

export function getMortgageSeries(signal?: AbortSignal): Promise<MortgageSeries> {
  return getJson("/data/hipotecas.json", signal);
}
