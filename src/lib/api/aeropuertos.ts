import { getJson } from "./client";

/** Passengers of one airport in a month, from Eurostat (avia_paoa). */
export interface Airport {
  /** ICAO code, e.g. LEMD. */
  code: string;
  name: string;
  /** Null for an airport missing from the list of scripts/aeropuertos.mjs: in the table, not on the map. */
  lon: number | null;
  lat: number | null;
  /** Passengers on board, arriving and leaving. */
  passengers: number;
  /** In the same month a year earlier, or null when there is no figure. */
  previous: number | null;
  /** Percentage change against that month. */
  change: number | null;
}

/** The last month with every airport, refreshed by CI (scripts/actualizar-aeropuertos.mjs). */
export interface AirportPassengers {
  /** AAAA-MM. */
  month: string;
  previousMonth: string;
  /** ISO date of the last update of the dataset at Eurostat. */
  updated: string;
  source: { name: string; dataset: string; measure: string; license: string; url: string };
  total: { passengers: number; previous: number; change: number | null };
  /** From the most passengers to the fewest. */
  airports: Airport[];
}

export function getAirportPassengers(signal?: AbortSignal): Promise<AirportPassengers> {
  return getJson("/data/aeropuertos.json", signal);
}
