import type { OilGrade } from "@/constants/oliveOil";
import { getJson } from "./client";

/** The last price of a market, with the Monday of its week. */
export interface MarketPrice {
  week: string;
  price: number;
}

/** Refreshed by CI from the European Commission (scripts/actualizar-aceite.mjs, OD-64). */
export interface OliveOilPrices {
  source: { publisher: string; title: string; url: string; license: string; licenseUrl: string; terms: string };
  /** «€/100 kg», as the source gives them. The page divides by 100. */
  unit: string;
  /** Monday of each week, as ISO dates. The series of `spain` are parallel to it. */
  weeks: string[];
  /** The national average that Spain reports; null where a week is missing (never 0). */
  spain: Record<OilGrade, (number | null)[]>;
  /** By the code of the market; null if it doesn't report that grade lately. */
  markets: Record<string, Record<OilGrade, MarketPrice | null>>;
}

export function getOliveOilPrices(signal?: AbortSignal): Promise<OliveOilPrices> {
  return getJson("/data/aceite.json", signal);
}
