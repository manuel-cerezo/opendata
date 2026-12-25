import { getJson } from "./client";

/** People registered each year, parallel to `years`; null where the municipality has no figure. */
export type PadronSeries = (number | null)[];

/** Spain or a province: how many municipalities have a figure in the last year, and its people each year. */
export interface PadronPlace {
  municipalities: number;
  population: number[];
}

/** INE code, name, population of the last year and of the year before. */
export type RankedMunicipality = [code: string, name: string, population: number, yearAgo: number | null];

/** What /padron shows without any municipality (scripts/actualizar-padron.mjs, OD-80). */
export interface Padron {
  /** ISO date of the last change of the table of the INE. */
  updated: string;
  source: { publisher: string; title: string; url: string; table: string; license: string; licenseUrl: string };
  /** 1996, 1998 … the last one: there was no revision in 1997. */
  years: number[];
  spain: PadronPlace;
  /** By INE code. */
  provinces: Record<string, PadronPlace>;
  largest: RankedMunicipality[];
  smallest: RankedMunicipality[];
}

/** Men and women of the last year, as the INE gives them; null if it doesn't. */
export type PadronSexes = [men: number, women: number] | null;

/** Every municipality of a province, by its INE code: its people each year, and the men and women of the last one. */
export interface PadronProvince {
  years: number[];
  municipalities: Record<string, [name: string, population: PadronSeries, sexes: PadronSexes]>;
}

/** What the search needs: code, name and population of the last year, null if it no longer exists. */
export interface PadronIndex {
  year: number;
  municipalities: [code: string, name: string, population: number | null][];
}

export const getPadron = (signal?: AbortSignal): Promise<Padron> => getJson("/data/padron.json", signal);

export const getPadronProvince = (code: string, signal?: AbortSignal): Promise<PadronProvince> =>
  getJson(`/data/padron/${code}.json`, signal);

export const getPadronIndex = (signal?: AbortSignal): Promise<PadronIndex> => getJson("/data/padron/municipios.json", signal);
