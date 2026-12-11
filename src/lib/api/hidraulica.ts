import { getJson } from "./client";

/** Electricity from hydro power plants in a period, in GWh, from Red Eléctrica. */
export interface HydroPeriod {
  energy: number;
  /** Percentage of all the electricity produced in Spain. */
  share: number;
  /** Same period a year earlier, or null without data. */
  lastYear: number | null;
  /** Mean of the same period in earlier years, or null when there are too few. */
  normal: number | null;
}

/** Refreshed by CI with the reservoirs (scripts/actualizar-hidraulica.mjs). */
export interface HydroPower {
  /** ISO date of the last update of Red Eléctrica. */
  updated: string;
  /** Years in the normal. */
  years: number;
  /** Last whole week, Monday to Sunday (ISO dates). */
  week: HydroPeriod & { start: string; end: string };
  /** Last twelve whole months, oldest first ("2026-11"). */
  months: (HydroPeriod & { month: string })[];
}

export function getHydroPower(signal?: AbortSignal): Promise<HydroPower> {
  return getJson("/data/hidraulica.json", signal);
}
