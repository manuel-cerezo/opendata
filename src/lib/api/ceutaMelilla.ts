import { getJson } from "./client";

/** A reading of the SAIH Guadalquivir, refreshed once a day by CI (see scripts/ceuta-melilla.mjs). */
export interface CityReservoir {
  code: string;
  name: string;
  city: "Ceuta" | "Melilla";
  /** hm³ */
  capacity: number;
  /** hm³ */
  volume: number;
  /** As the SAIH publishes it, with two decimals. */
  percent: number;
  /** Metres above sea level; null when the gauge gives no reading. */
  level: number | null;
  maxLevel: number | null;
}

export interface CityReservoirs {
  source: string;
  url: string;
  legalUrl: string;
  /** ISO date with the offset of mainland Spain: when the page was read. */
  updated: string;
  reservoirs: CityReservoir[];
}

export function getCityReservoirs(signal?: AbortSignal): Promise<CityReservoirs> {
  return getJson("/data/ceuta-melilla.json", signal);
}
