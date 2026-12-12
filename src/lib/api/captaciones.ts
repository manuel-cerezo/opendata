import { getJson } from "./client";

/** Island total of one kind of work in one year, in litres per second. */
export interface WorksTotal {
  year: number;
  flow: number;
  /** Works that gave some water that year. */
  working: number;
}

/** [longitude, latitude, flow of the last year in l/s, or null if unknown]. */
export type FlowPoint = [lon: number, lat: number, flow: number | null];

/** Galleries, wells and springs of Tenerife (scripts/actualizar-captaciones.mjs). */
export interface TenerifeWorks {
  source: string;
  publisher: string;
  license: string;
  licenseUrl: string;
  url: string;
  /** When the inventory was last updated, as YYYY-MM. */
  updated: string;
  unit: "l/s";
  counts: { galerias: number; pozos: number; manantiales: number };
  totals: { galerias: WorksTotal[]; pozos: WorksTotal[] };
  points: { galerias: FlowPoint[]; pozos: FlowPoint[]; manantiales: [lon: number, lat: number][] };
}

export function getTenerifeWorks(signal?: AbortSignal): Promise<TenerifeWorks> {
  return getJson("/data/captaciones-tenerife.json", signal);
}
