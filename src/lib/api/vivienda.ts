import { getJson } from "./client";

/** Average appraised value of a quarter in €/m²; null where the Ministry has no figure. */
export type HousingSeries = (number | null)[];

/** Refreshed by CI from the Ministerio de Vivienda y Agenda Urbana (scripts/actualizar-vivienda.mjs, OD-65). */
export interface HousingValues {
  /** ISO date of the Ministry's file. */
  updated: string;
  source: {
    publisher: string;
    title: string;
    url: string;
    catalog: string;
    file: string;
    license: string;
    licenseUrl: string;
  };
  /** «1995-Q1» … the last quarter published. The series below are parallel to it. */
  quarters: string[];
  spain: HousingSeries;
  /** By INE code. */
  provinces: Record<string, HousingSeries>;
}

export function getHousingValues(signal?: AbortSignal): Promise<HousingValues> {
  return getJson("/data/vivienda.json", signal);
}
