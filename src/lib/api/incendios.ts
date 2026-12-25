import { getJson } from "./client";

/** A year that is over. */
export interface BurnedYear {
  /** Hectares in the whole year. It includes the 31st of December, which is in no week. */
  total: number;
  /** Hectares of each of its 52 weeks (see src/constants/wildfires.ts). */
  weeks: number[];
}

/** Refreshed by CI from EFFIS (scripts/actualizar-incendios.mjs, OD-58). */
export interface BurnedArea {
  source: { publisher: string; title: string; url: string; method: string; license: string; licenseUrl: string; terms: string };
  unit: string;
  /** The current year; in the first days of January, still the one before. */
  year: number;
  /** Last day of its last week. */
  until: string;
  /** Hectares of each week that is over and published. The rest aren't here: they aren't zeros. */
  weeks: number[];
  /** The years before it, from 2006. */
  history: Record<string, BurnedYear>;
}

export function getBurnedArea(signal?: AbortSignal): Promise<BurnedArea> {
  return getJson("/data/incendios.json", signal);
}
