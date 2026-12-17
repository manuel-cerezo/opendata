import { getJson } from "./client";

/** A figure so far this year and in the same days of the year before. */
export interface YearToDate {
  previous: number;
  current: number;
}

/** What the daily report of the DGT counts: 24 hours after the crash, on interurban roads. */
export interface DailyFigures {
  deaths: YearToDate;
  /** Crashes with someone dead. */
  fatalCrashes: YearToDate;
  /** Injured people admitted to a hospital. */
  hospitalized: YearToDate;
}

/** Refreshed by CI from the DGT (scripts/actualizar-trafico.mjs, OD-61). */
export interface RoadDeaths {
  /** ISO date of the last day in the daily report. */
  until: string;
  year: number;
  spain: DailyFigures;
  /**
   * People dead in each month on interurban roads, counted at 24 hours, by year since 1993.
   * The current year only up to the month of `until`, which may be half way through.
   */
  months: Record<string, number[]>;
  /** Years of `months` from the daily report: provisional, not yet in the yearbook. */
  provisional: number[];
  /** The last statistical yearbook: definitive, all the roads, counted at 30 days. */
  yearbook: {
    year: number;
    years: number[];
    /** Dead within 30 days of the crash, each year of `years`. */
    deaths: number[];
    /** Crashes with victims, each year of `years`. */
    crashes: number[];
  };
  /** By INE code. */
  provinces: Record<string, DailyFigures & { yearbook: { deaths: number[]; crashes: number[] } }>;
}

export function getRoadDeaths(signal?: AbortSignal): Promise<RoadDeaths> {
  return getJson("/data/trafico.json", signal);
}
