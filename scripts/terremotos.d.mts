export type EarthquakeWindowDays = 3 | 10 | 30;

export interface EarthquakeSource {
  name: string;
  dataset: string;
  url: string;
  dataUrl: string;
  license: string;
  licenseNote: string;
  licenseUrl: string;
}

export interface Earthquake {
  id: string;
  /** ISO UTC de `fecha`, no `fechalocal`. */
  time: string;
  timestamp: number;
  lon: number;
  lat: number;
  magnitude: number | null;
  magnitudeType: string | null;
  depthKm: number | null;
  intensity: string | null;
  place: string;
}

export interface EarthquakeCounts {
  source: number;
  invalid: number;
  outside: number;
  expired: number;
  duplicates: number;
}

export interface EarthquakeWindow {
  days: EarthquakeWindowDays;
  earthquakes: Earthquake[];
  counts: EarthquakeCounts;
}

export interface EarthquakeData {
  source: EarthquakeSource;
  updated: string;
  updatedFrom: "ign" | "descarga";
  windows: Partial<Record<EarthquakeWindowDays, EarthquakeWindow>>;
}

export interface GeographicBox {
  key: string;
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

export const SOURCE_URL: string;
export const SOURCE_PAGE_URL: string;
export const SOURCE_LICENSE_URL: string;
export const SOURCE: EarthquakeSource;
export const EARTHQUAKE_WINDOWS: EarthquakeWindowDays[];
export const STALE_AFTER_MS: number;
export const GEOGRAPHIC_BOXES: GeographicBox[];

export function isInSpainAndSurroundings(lon: number, lat: number): boolean;
export function isInCanary(lon: number, lat: number): boolean;
export function parseIgnDate(value: unknown): number | null;
export function parseDateHeader(value: unknown): number | null;
export function readGeoJsonVariable(text: string, name: string): { present: boolean; value: unknown };
export function parseIgnSource(
  text: string,
  options?: { now?: number | string; lastModified?: string | null },
): EarthquakeData;
export function findSnapshotProblem(snapshot: unknown): string | null;
export function serializeEarthquakeSnapshot(data: EarthquakeData): string;
