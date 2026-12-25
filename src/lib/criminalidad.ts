import { CRIME_TYPES, MIN_CASES, type CrimeType } from "@/constants/crime";
import { PROVINCES } from "@/constants/provinces";
import type { CrimeCounts, KnownCrime } from "./api/criminalidad";
import { MAX_DESCRIPTION } from "./pagesSeo";
import { provinceSlug } from "./provincias";

// The offences known to the police, from the Ministerio del Interior (OD-62). They aren't all the ones that
// happen. The provinces always go in alphabetical order, and nothing here ranks them: no best or worst, no
// «most dangerous», no colours for good and bad. Only the same months of two years are ever compared.

export const CRIME_PATH = "/criminalidad";

const integerFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const twoDecimals = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatCases = (cases: number) => integerFmt.format(cases);

/** «1.881.000», «14.000», «2.760»: for the text; the tables have them whole. */
export function roundCases(cases: number): string {
  const step = cases >= 10_000 ? 1_000 : cases >= 1_000 ? 10 : 1;
  return integerFmt.format(Math.round(cases / step) * step);
}

/** Per 1,000 people: «37,9», «0,53», and «< 0,01» rather than a zero that isn't. */
export function formatRate(rate: number): string {
  if (rate === 0) return "0";
  if (rate < 0.01) return "<\u00a00,01";
  return (rate < 1 ? twoDecimals : oneDecimal).format(rate);
}

/** «+2,3 %», «−0,4 %», «0,0 %». */
export function formatChange(percent: number): string {
  const text = oneDecimal.format(Math.abs(percent));
  return text === "0,0" ? "0,0 %" : `${percent > 0 ? "+" : "−"}${text} %`;
}

const MONTHS = ["marzo", "junio", "septiembre", "diciembre"];
/** «de enero a septiembre». */
export const monthsText = ({ quarter }: KnownCrime) => `de enero a ${MONTHS[quarter - 1]}`;
/** Whether the figures are of a whole year. */
export const isWholeYear = ({ quarter }: KnownCrime) => quarter === 4;

export interface CrimePlace {
  /** INE code; «00» for Spain. */
  code: string;
  name: string;
  slug: string;
  /** «en España», «en Soria». */
  inside: string;
}

export const SPAIN_PLACE: CrimePlace = { code: "00", name: "España", slug: "", inside: "en España" };

const byName = new Intl.Collator("es-ES");
/** Every province, Ceuta and Melilla, in alphabetical order: the only one they ever have. */
export const CRIME_PLACES: CrimePlace[] = PROVINCES.map(({ code, name }) => ({ code, name, slug: provinceSlug(name), inside: `en ${name}` })).sort((a, b) =>
  byName.compare(a.name, b.name),
);

export const placeBySlug = (slug: string | null) => CRIME_PLACES.find((p) => p.slug === slug) ?? SPAIN_PLACE;

export const countsOf = (data: KnownCrime, place: CrimePlace): CrimeCounts => (place === SPAIN_PLACE ? data.spain : data.provinces[place.code]);

const perThousand = (cases: number, people: number) => (cases / people) * 1000;
const changeOf = (now: number, before: number) => (now / before - 1) * 100;

export interface CrimeFigures {
  cases: number;
  casesBefore: number;
  /** Per 1,000 people, each year with its own population. */
  rate: number;
  rateBefore: number;
  /** Change of the rate in a year, in percent. Null with fewer than MIN_CASES in either year. */
  change: number | null;
}

/** One type of offence in one place, this year and the one before. */
export function crimeFigures(data: KnownCrime, counts: CrimeCounts, type: CrimeType = "total"): CrimeFigures {
  const i = data.types.indexOf(type);
  const cases = counts.now[i];
  const casesBefore = counts.before[i];
  const rate = perThousand(cases, counts.population.at(-1)!);
  const rateBefore = perThousand(casesBefore, counts.population.at(-2)!);
  return { cases, casesBefore, rate, rateBefore, change: Math.min(cases, casesBefore) < MIN_CASES ? null : changeOf(rate, rateBefore) };
}

/** How much the offences and the people have changed in a year, in percent: the rate moves with both. */
export function crimeAndPeople({ population, now, before }: CrimeCounts): { cases: number; people: number } {
  return { cases: changeOf(now[0], before[0]), people: changeOf(population.at(-1)!, population.at(-2)!) };
}

export interface CrimeRow extends CrimeFigures {
  key: CrimeType;
  name: string;
  /** 0 for the total, 1 for its two halves, 2 for their types and 3 for the parts of these. */
  level: number;
}

const LEVELS = new Map<CrimeType, number>();
for (const { key, parent } of CRIME_TYPES) LEVELS.set(key, parent ? LEVELS.get(parent)! + 1 : 0);

/** Every type in one place, in the order of the Ministry. */
export const crimeByType = (data: KnownCrime, place: CrimePlace): CrimeRow[] =>
  CRIME_TYPES.map(({ key, name }) => ({ key, name, level: LEVELS.get(key)!, ...crimeFigures(data, countsOf(data, place), key) }));

export type CrimeProvince = CrimePlace & CrimeFigures;

/** All the offences in every province, in alphabetical order. */
export const crimeByProvince = (data: KnownCrime): CrimeProvince[] =>
  CRIME_PLACES.map((place) => ({ ...place, ...crimeFigures(data, countsOf(data, place)) }));

/** The rate of the same months of each year, since 2016. */
export function crimeSeries(data: KnownCrime, place: CrimePlace): { year: number; cases: number; rate: number }[] {
  const { population, total } = countsOf(data, place);
  return data.years.map((year, i) => ({ year, cases: total[i], rate: perThousand(total[i], population[i]) }));
}

export const crimeTitle = "Delitos conocidos en España, por provincia";

const FALLBACK = "Cuántos delitos conoce la policía en cada provincia por cada 1.000 habitantes y cómo cambian en un año, con datos del Ministerio del Interior.";

export function crimeDescription(data: KnownCrime | undefined): string {
  if (!data) return FALLBACK;
  const { rate } = crimeFigures(data, data.spain);
  const text = `${formatRate(rate)} delitos conocidos por cada 1.000 habitantes en España, ${monthsText(data)} de ${data.year}. Cada provincia, su cambio en un año y cómo leerlo.`;
  return text.length <= MAX_DESCRIPTION ? text : FALLBACK;
}
