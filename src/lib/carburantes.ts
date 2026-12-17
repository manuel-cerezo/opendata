import { PROVINCES } from "@/constants/provinces";
import type { Fuel, FuelAverages, FuelPrices } from "./api/carburantes";
import { formatDate } from "./format";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";
import { provinceSlug } from "./provincias";

// The prices of petrol and diesel by province (OD-53), shared by the pages and the map.

export const FUEL_PATH = "/carburantes";

/** «Gasolina 95» for the tables, «la gasolina» to write about it. */
export const FUELS: Record<Fuel, { label: string; short: string; the: string }> = {
  g95: { label: "Gasolina 95", short: "Gasolina", the: "la gasolina 95" },
  goa: { label: "Diésel (gasóleo A)", short: "Diésel", the: "el diésel" },
};

export const FUEL_KEYS = Object.keys(FUELS) as Fuel[];

export interface FuelProvince {
  /** INE code. */
  code: string;
  name: string;
  slug: string;
  prices: FuelAverages;
}

/** The 52 provinces, in alphabetical order, with their prices of the day. */
export function fuelProvinces(data: FuelPrices): FuelProvince[] {
  return PROVINCES.filter((p) => data.provinces[p.code])
    .map((p) => ({ code: p.code, name: p.name, slug: provinceSlug(p.name), prices: data.provinces[p.code] }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** «/carburantes/cadiz»: the same slug as the page of its reservoirs. */
export function fuelProvincePath(name: string): string {
  return `${FUEL_PATH}/${provinceSlug(name)}`;
}

const priceFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 3, maximumFractionDigits: 3 });
const centsFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** «1,436»: with three decimals, as on the poles of the stations. */
export const formatPrice = (price: number) => priceFmt.format(price);

/** Below half a tenth of a cent, two prices are the same. */
const SAME_CENTS = 0.05;

const cents = (a: number, b: number) => Math.round((a - b) * 1000) / 10;

/** «2,1 céntimos más que», «0,4 céntimos menos que» or «lo mismo que». */
export function centsText(price: number, other: number): string {
  const diff = cents(price, other);
  if (Math.abs(diff) < SAME_CENTS) return "lo mismo que";
  return `${centsFmt.format(Math.abs(diff))} céntimos ${diff > 0 ? "más" : "menos"} que`;
}

/** «+2,1», «−0,4» or «=»: cents against another price, for the tables. */
export function formatCents(price: number, other: number): string {
  const diff = cents(price, other);
  if (Math.abs(diff) < SAME_CENTS) return "=";
  return `${diff > 0 ? "+" : "−"}${centsFmt.format(Math.abs(diff))}`;
}

/** Bounds of the tints of the map, in cents against the average of Spain. */
export const FUEL_RAMP = [-5, -2, 2, 5];

/** The tint of a province on the map: the cheaper, the lighter. */
export function fuelRampClass(price: number, spain: number): number {
  const diff = cents(price, spain);
  return 1 + FUEL_RAMP.filter((bound) => diff >= bound).length;
}

/** «17/12», for the titles. */
const shortDate = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** «17 de diciembre de 2026, a las 08:03». */
export function pricesWhen(date: string, time: string | null): string {
  return `${formatDate(date)}${time ? `, a las ${time}` : ""}`;
}

function firstShort(titles: string[]): string {
  return titles.find((title) => title.length < MAX_TITLE) ?? titles.at(-1)!;
}

function firstFitting(descriptions: string[]): string {
  return descriptions.find((text) => text.length <= MAX_DESCRIPTION) ?? descriptions.at(-1)!;
}

/**
 * For «precio gasolina Cádiz hoy»: «Precio de la gasolina en Cádiz hoy (17/12): 1,419 €/l».
 * Shorter for the long names, before Google cuts them.
 */
export function fuelProvinceTitle(name: string, prices: FuelAverages, date: string): string {
  const price = prices.g95 === null ? "" : `: ${formatPrice(prices.g95)} €/l`;
  return firstShort([
    `Precio de la gasolina en ${name} hoy (${shortDate(date)})${price}`,
    `Gasolina en ${name} hoy (${shortDate(date)})${price}`,
    `Gasolina en ${name} (${shortDate(date)})${price}`,
  ]);
}

/** «La gasolina 95 cuesta de media 1,419 €/l en Cádiz y el diésel, 1,617 €/l, …». */
export function fuelProvinceDescription(name: string, prices: FuelAverages, date: string): string {
  const { g95, goa } = prices;
  if (g95 === null || goa === null) return `Precio medio de la gasolina y el diésel en ${name}, con datos del Ministerio.`;
  const start = `La gasolina 95 cuesta de media ${formatPrice(g95)} €/l en ${name} y el diésel, ${formatPrice(goa)} €/l`;
  return firstFitting([
    `${start}, el ${formatDate(date)}. Las gasolineras más baratas y cómo ha cambiado el precio.`,
    `${start}, el ${formatDate(date)}. Las gasolineras más baratas.`,
    `${start}, el ${formatDate(date)}.`,
    `${start}.`,
  ]);
}

/** The page of all the provinces. */
export function fuelSpainTitle(date: string): string {
  return firstShort([
    `Precio de la gasolina y el diésel hoy (${shortDate(date)}), por provincias`,
    `Precio de la gasolina y el diésel hoy (${shortDate(date)})`,
  ]);
}

export function fuelSpainDescription(data: FuelPrices): string {
  const { g95, goa } = data.spain;
  if (g95 === null || goa === null) return "Precio medio de la gasolina y el diésel en cada provincia, con datos del Ministerio.";
  return firstFitting([
    `La gasolina 95 cuesta de media ${formatPrice(g95)} €/l en España y el diésel, ${formatPrice(goa)} €/l, el ` +
      `${formatDate(data.date)}. El precio en cada provincia y cómo ha cambiado.`,
    `La gasolina 95 cuesta de media ${formatPrice(g95)} €/l en España y el diésel, ${formatPrice(goa)} €/l, el ${formatDate(data.date)}.`,
  ]);
}

/** The cheapest and the dearest province for a fuel. */
export function extremes(provinces: FuelProvince[], fuel: Fuel): { cheapest: FuelProvince; dearest: FuelProvince } | null {
  const priced = provinces.filter((p) => p.prices[fuel] !== null);
  if (!priced.length) return null;
  const sorted = [...priced].sort((a, b) => a.prices[fuel]! - b.prices[fuel]!);
  return { cheapest: sorted[0], dearest: sorted.at(-1)! };
}
