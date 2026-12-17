import { getJson } from "./client";

/** A dam of the Consejo Insular de Aguas de Gran Canaria at the end of a month (see scripts/presas-gran-canaria.mjs). */
export interface GranCanariaDam {
  name: string;
  /** m³ */
  capacity: number;
  /** m³ */
  volume: number;
  /** Metres of water; null when the sheet leaves it blank. */
  height: number | null;
  maxHeight: number | null;
}

export interface GranCanariaDams {
  source: string;
  /** The page of the Consejo with its yearly workbooks. */
  url: string;
  /** The workbook read. */
  file: string;
  legalUrl: string;
  /** «2026-11»: the levels are those at the end of that month. */
  month: string;
  reservoirs: GranCanariaDam[];
  /** The dam of Soria, of the Comunidad de Aguas La Lumbre: apart, never in the percentage. */
  soria: {
    /** m³: its highest level on record, that the sheet takes as 100 %. */
    capacity: number;
    volume: number;
    /** First month of the run of zeros up to `month`, or null. */
    zeroSince: string | null;
    /** First month the workbook covers. */
    firstMonth: string;
  } | null;
  /** The seven dams together at the end of every month of the workbook with all of them read. */
  months: { month: string; volume: number; percent: number }[];
}

export function getGranCanariaDams(signal?: AbortSignal): Promise<GranCanariaDams> {
  return getJson("/data/presas-gran-canaria.json", signal);
}
