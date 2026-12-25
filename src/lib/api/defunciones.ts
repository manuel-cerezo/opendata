import { getJson } from "./client";

/** Deaths of each week; null where the INE has no figure (never 0). */
export type DeathSeriesValues = (number | null)[];

/** Refreshed by CI from the INE (scripts/actualizar-defunciones.mjs, OD-54). */
export interface WeeklyDeaths {
  /** ISO date of the table of the INE. */
  updated: string;
  source: { publisher: string; title: string; url: string; terms: string };
  /** «2018-W01» … the last week published. The series below are parallel to it. */
  weeks: string[];
  /** From this week on the figures are estimates that the INE still revises. */
  provisionalFrom: string | null;
  spain: DeathSeriesValues;
  /** By INE code of the community. */
  communities: Record<string, DeathSeriesValues>;
  /** Dead in Spain who lived abroad: in the total, but in no community. */
  nonResident: DeathSeriesValues;
}

export function getWeeklyDeaths(signal?: AbortSignal): Promise<WeeklyDeaths> {
  return getJson("/data/defunciones.json", signal);
}
