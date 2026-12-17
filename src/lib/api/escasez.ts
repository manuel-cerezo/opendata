import { getJson } from "./client";

export type ScarcityScenario = "normalidad" | "prealerta" | "alerta" | "emergencia";

/** One territorial unit of scarcity (UTE) of the drought plans. */
export interface ScarcityUnit {
  code: string;
  name: string;
  /** Scarcity index of the last month, 0–1: the lower, the less water for its uses. */
  index: number;
  scenario: ScarcityScenario;
  /** Index of each month of `months`; null when the report has no figure. */
  history: (number | null)[];
  /** Scenario of each month of `months`, 0 normalidad … 3 emergencia. */
  scenarios: (0 | 1 | 2 | 3 | null)[];
}

/** River basin district of the report: those of the State, Ceuta and Melilla. */
export interface ScarcityDistrict {
  /** ES010… for Miño-Sil, ES150 for Ceuta. */
  code: string;
  /** As the reservoirs name their basin ("Miño-Sil", "Júcar"…). */
  name: string;
  units: ScarcityUnit[];
}

/** Last monthly report of the Observatorio Nacional de la Sequía, refreshed by CI (scripts/actualizar-escasez.mjs). */
export interface Scarcity {
  /** Situation at this date ("2026-10-31"). */
  date: string;
  /** Month of the report ("2026-11"). */
  report: string;
  /** When the Ministry published it. */
  updated: string | null;
  source: { page: string; report: string | null; annex: string };
  /** The twelve months of `history`, the last one that of `date`. */
  months: string[];
  count: Record<ScarcityScenario, number>;
  districts: ScarcityDistrict[];
}

export function getScarcity(signal?: AbortSignal): Promise<Scarcity> {
  return getJson("/data/escasez.json", signal);
}
