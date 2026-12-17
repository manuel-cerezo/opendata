import { getJson } from "./client";

/** The two fuels: gasolina 95 E5 and gasóleo A. */
export type Fuel = "g95" | "goa";

export interface FuelSource {
  name: string;
  author: string;
  url: string;
  license: string;
}

/** Average price of each fuel in euros per litre, and how many stations it comes from. */
export interface FuelAverages {
  g95: number | null;
  goa: number | null;
  g95Stations: number;
  goaStations: number;
  /** The average a week before, if there is one. */
  g95Week?: number | null;
  goaWeek?: number | null;
}

/** The averages of the day, by province (public/data/carburantes.json, scripts/carburantes.mjs). */
export interface FuelPrices {
  /** `2026-12-17`. */
  date: string;
  /** Peninsular time of the prices, `08:03`. */
  time: string | null;
  source: FuelSource;
  spain: FuelAverages;
  /** Keyed by INE province code. */
  provinces: Record<string, FuelAverages>;
}

export interface FuelStation {
  price: number;
  name: string;
  address: string;
  town: string;
}

/** The cheapest stations of each province (public/data/carburantes-gasolineras.json). */
export interface CheapestStations {
  date: string;
  time: string | null;
  provinces: Record<string, Record<Fuel, FuelStation[]>>;
}

type Series = Record<Fuel, (number | null)[]>;

/** One average a day (public/data/carburantes-historico.json). */
export interface FuelHistory {
  source: FuelSource;
  dates: string[];
  spain: Series;
  provinces: Record<string, Series>;
}

export const getFuelPrices = (signal?: AbortSignal): Promise<FuelPrices> => getJson("/data/carburantes.json", signal);

export const getCheapestStations = (signal?: AbortSignal): Promise<CheapestStations> =>
  getJson("/data/carburantes-gasolineras.json", signal);

export const getFuelHistory = (signal?: AbortSignal): Promise<FuelHistory> => getJson("/data/carburantes-historico.json", signal);
