import { getJson } from "./client";

/** The groups of sources in electricidad.json (see scripts/electricidad.mjs). */
export type SourceKey =
  | "eolica"
  | "solar"
  | "hidraulica"
  | "otrasRenovables"
  | "nuclear"
  | "cicloCombinado"
  | "cogeneracion"
  | "otrasNoRenovables";

/** GWh of a week, from Red Eléctrica. */
export interface ElectricityFigures {
  /** All the electricity produced in Spain. */
  total: number;
  /** What was consumed (demand at the power stations). */
  demand: number;
  /** Percentage of the electricity produced that came from renewable sources. */
  renewable: number;
  mix: Record<SourceKey, number>;
}

/** A whole week, Monday to Sunday (ISO dates). */
export interface ElectricityWeek extends ElectricityFigures {
  start: string;
  end: string;
  /** The same week a year earlier (52 weeks before), or null without data. */
  lastYear: { demand: number; renewable: number } | null;
}

/** Refreshed by CI with the reservoirs (scripts/actualizar-electricidad.mjs). */
export interface Electricity {
  /** ISO date of the last update of Red Eléctrica. */
  updated: string;
  /** Years in the normal. */
  years: number;
  /** The last week a year earlier. */
  lastYear: ElectricityFigures;
  /** Mean of the last week in the earlier years. */
  normal: ElectricityFigures;
  /** The last 52 whole weeks, oldest first. */
  weeks: ElectricityWeek[];
}

export function getElectricity(signal?: AbortSignal): Promise<Electricity> {
  return getJson("/data/electricidad.json", signal);
}
