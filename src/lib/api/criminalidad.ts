import type { CrimeType } from "@/constants/crime";
import { getJson } from "./client";

export interface CrimeCounts {
  /** People on the 1st of January of each of `years`. */
  population: number[];
  /** Every known offence of each of `years`, always from January to the same month. */
  total: number[];
  /** Offences of each of `types`, the year before and this one. */
  before: number[];
  now: number[];
}

/** Refreshed by CI from the Ministerio del Interior and the INE (scripts/actualizar-criminalidad.mjs, OD-62). */
export interface KnownCrime {
  source: { publisher: string; title: string; url: string; method: string; terms: string; population: string; populationUrl: string; changes: string };
  /** When the Ministry last changed the table, as an ISO date. */
  updated: string;
  /** The figures go from the 1st of January to the end of this quarter: they aren't of the quarter alone. */
  year: number;
  quarter: number;
  until: string;
  /** From 2016. The series are parallel to it. */
  years: number[];
  types: CrimeType[];
  spain: CrimeCounts;
  /** What happened abroad: it's in the total of Spain and in no province. */
  abroad: Omit<CrimeCounts, "population">;
  /** By INE code. */
  provinces: Record<string, CrimeCounts>;
}

export function getKnownCrime(signal?: AbortSignal): Promise<KnownCrime> {
  return getJson("/data/criminalidad.json", signal);
}
