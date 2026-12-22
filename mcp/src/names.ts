import { PROVINCES, type Province } from "@/constants/provinces";
import { normalize } from "@/lib/embalses";

/** Something the client can fix: the text goes back to it as it is. */
export class QueryError extends Error {}

/** «Miño - Sil» and «mino-sil» are the same name. */
export const nameKey = (text: string) =>
  normalize(text)
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const LISTED = 60;
const listNames = (names: string[]) =>
  names.length > LISTED ? `${names.slice(0, LISTED).join(", ")} y ${names.length - LISTED} más` : names.join(", ");

/** The whole name if there is one; otherwise, those that contain the text. */
export function findByName<T>(items: T[], text: string, namesOf: (item: T) => string[]): T[] {
  const wanted = nameKey(text);
  if (!wanted) return [];
  const exact = items.filter((item) => namesOf(item).some((name) => nameKey(name) === wanted));
  return exact.length ? exact : items.filter((item) => namesOf(item).some((name) => nameKey(name).includes(wanted)));
}

/** The only one with that name, or an error that lists the possible ones. */
export function oneByName<T>(what: string, items: T[], text: string, namesOf: (item: T) => string[]): T {
  const found = findByName(items, text, namesOf);
  if (found.length === 1) return found[0];
  const names = (of: T[]) => listNames(of.map((item) => namesOf(item)[0]));
  throw new QueryError(
    found.length
      ? `«${text}» puede ser más de una ${what}: ${names(found)}. Escribe el nombre completo.`
      : `No hay ninguna ${what} que se llame «${text}». Las que hay: ${names(items)}.`,
  );
}

/** Other names of the provinces, besides those of the INE that the web uses. */
const PROVINCE_ALIASES: Record<string, string[]> = {
  "01": ["Araba", "Vitoria", "Vitoria-Gasteiz"],
  "03": ["Alacant"],
  "07": ["Baleares", "Illes Balears", "Mallorca", "Palma de Mallorca"],
  "12": ["Castelló", "Castellón de la Plana"],
  "15": ["La Coruña", "Coruña"],
  "17": ["Gerona"],
  "20": ["Guipúzcoa", "San Sebastián", "Donostia"],
  "25": ["Lérida"],
  "26": ["Logroño"],
  "31": ["Nafarroa", "Pamplona", "Iruña"],
  "32": ["Orense"],
  "33": ["Oviedo", "Principado de Asturias"],
  "35": ["Gran Canaria"],
  "38": ["Tenerife"],
  "39": ["Santander"],
  "46": ["València"],
  "48": ["Vizcaya", "Bilbao"],
};

export const provinceNames = (province: Province) => [province.name, ...(PROVINCE_ALIASES[province.code] ?? [])];

export const findProvince = (text: string): Province => oneByName("provincia", PROVINCES, text, provinceNames);
