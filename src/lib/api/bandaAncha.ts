import type { Technology } from "@/constants/broadband";
import { getJson } from "./client";

/** Lines of each technology; null where the source gives none (never 0). */
export type TechnologyLines = Record<Technology, number | null>;

/** Refreshed by CI from the CNMC (scripts/actualizar-banda-ancha.mjs, OD-66). Shared under CC BY-SA, as the original. */
export interface Broadband {
  source: {
    publisher: string;
    title: string;
    url: string;
    provincesUrl: string;
    license: string;
    licenseUrl: string;
    terms: string;
    changes: string;
  };
  /** When the CNMC updated each of its two files, as ISO dates. */
  updated: { months: string; provinces: string };
  /** «2026-10». The series of `spain` are parallel to it. */
  months: string[];
  spain: Record<Technology, (number | null)[]>;
  /** Lines per 100 people in Spain in the last month. */
  rate: number;
  /** The year of `provinces`. It has its own operators and date: it isn't mixed with the months. */
  year: number;
  /** Lines per 100 people in Spain that year. */
  yearRate: number;
  /** By INE code. `rate` is all their lines per 100 people. */
  provinces: Record<string, TechnologyLines & { rate: number }>;
}

export function getBroadband(signal?: AbortSignal): Promise<Broadband> {
  return getJson("/data/banda-ancha.json", signal);
}
