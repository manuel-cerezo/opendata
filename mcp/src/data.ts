import type { AirportPassengers } from "@/lib/api/aeropuertos";
import type { BalearicSnapshot } from "@/lib/api/baleares";
import type { TenerifeWorks } from "@/lib/api/captaciones";
import type { CheapestStations, FuelHistory, FuelPrices } from "@/lib/api/carburantes";
import type { CityReservoirs } from "@/lib/api/ceutaMelilla";
import type { ReservoirArchive, ReservoirSnapshot } from "@/lib/api/embalses";
import type { Scarcity } from "@/lib/api/escasez";
import type { IneSeries } from "@/lib/api/ine";
import type { WeeklyRain } from "@/lib/api/pluviometros";
import type { Affiliates, RegisteredUnemployment, UnemploymentMap } from "@/lib/api/paro";
import type { GranCanariaDams } from "@/lib/api/presasGranCanaria";
import type { RainYear } from "@/lib/api/rainYear";
import type { RiverFlow } from "@/lib/api/rios";
import type { Groundwater } from "@/lib/api/subterraneas";
import type { WeeklyTemperature } from "@/lib/api/temperatura";
import type { EarthquakeData } from "@/lib/api/terremotos";
import type { RoadDeaths } from "@/lib/api/trafico";

/**
 * The files of public/data this server can read: the only ones. Nothing a client sends ever
 * reaches an address, and the original sources are never called.
 */
export interface DataFiles {
  embalses: ReservoirSnapshot;
  "embalses-historico": ReservoirArchive;
  baleares: BalearicSnapshot;
  "ceuta-melilla": CityReservoirs;
  "presas-gran-canaria": GranCanariaDams;
  "captaciones-tenerife": TenerifeWorks;
  lluvia: WeeklyRain;
  "lluvia-acumulada": RainYear;
  temperatura: WeeklyTemperature;
  rios: RiverFlow;
  escasez: Scarcity;
  subterraneas: Groundwater;
  carburantes: FuelPrices;
  "carburantes-gasolineras": CheapestStations;
  "carburantes-historico": FuelHistory;
  "paro-registrado": RegisteredUnemployment;
  "paro-provincias": UnemploymentMap;
  afiliados: Affiliates;
  trafico: RoadDeaths;
  indicadores: IneSeries;
  aeropuertos: AirportPassengers;
  terremotos: EarthquakeData;
}

export type DataFile = keyof DataFiles;
export type Load = <K extends DataFile>(file: K) => Promise<DataFiles[K]>;

/** The data can't be read now: the client gets this text, without details of the failure. */
export class DataError extends Error {}

/** How long a file is kept before asking for it again. The fastest ones change once a day. */
export const FRESH_MS = 10 * 60_000;
const TIMEOUT_MS = 8_000;

/**
 * Reads the files with `get` and keeps them parsed in memory. If one can't be renewed, the copy
 * at hand still serves: each answer says the date of its figures.
 */
export function createLoader(get: (path: string, signal: AbortSignal) => Promise<Response>, now: () => number = Date.now): Load {
  // Only finished values: in a Worker, a request can't wait for the fetch of another one.
  const files = new Map<DataFile, { value: unknown; until: number }>();
  return async <K extends DataFile>(file: K): Promise<DataFiles[K]> => {
    const kept = files.get(file);
    if (kept && kept.until > now()) return kept.value as DataFiles[K];
    try {
      const response = await get(`/data/${file}.json`, AbortSignal.timeout(TIMEOUT_MS));
      if (!response.ok) throw new Error(`${file}: ${response.status}`);
      const value = (await response.json()) as DataFiles[K];
      files.set(file, { value, until: now() + FRESH_MS });
      return value;
    } catch {
      if (kept) return kept.value as DataFiles[K];
      throw new DataError("Ahora no se pueden leer estos datos de OpenData. Prueba otra vez en unos minutos.");
    }
  };
}
