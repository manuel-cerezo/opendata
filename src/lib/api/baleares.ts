import { getJson } from "./client";

/** Monthly figures keep their own dates: the ODS and the drought page can lag independently. */
export interface BalearicSnapshot {
  source: string;
  license: string;
  licenseUrl: string;
  reserves: {
    month: string;
    total: number;
    islands: { name: string; sourceLabel: string; reserves: number }[];
    url: string;
    filename: string;
  };
  drought: { month: string; index: number; url: string };
}

export function getBalearicReserves(signal?: AbortSignal): Promise<BalearicSnapshot> {
  return getJson("/data/baleares.json", signal);
}
