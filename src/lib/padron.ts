import { PROVINCES } from "@/constants/provinces";
import type { Padron, PadronIndex, PadronPlace, PadronProvince, PadronSeries, PadronSexes } from "./api/padron";
import { normalize } from "./embalses";
import { formatNumber } from "./format";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";
import { provinceSlug } from "./provincias";
import { formatChange } from "./unemployment";

// The population of every municipality in the padrón, from the INE (OD-80).

export const PADRON_PATH = "/padron";

/** «/padron?m=28079»: the same page, with that municipality. */
export const municipalityPath = (code: string) => `${PADRON_PATH}?m=${code}`;

/** «/padron/cadiz»: the same slug as the pages of its unemployment and of its fuel prices. */
export const padronProvincePath = (name: string) => `${PADRON_PATH}/${provinceSlug(name)}`;

const provinceByCode = new Map(PROVINCES.map((p) => [p.code, p]));

/** The province of a municipality, from the first two figures of its code. */
export const provinceOf = (code: string) => provinceByCode.get(code.slice(0, 2));

export const provinceBySlug = (slug: string | undefined) => PROVINCES.find((p) => provinceSlug(p.name) === slug);

const millionsFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** «3.506.730»: the official figure, whole. */
export const formatPopulation = formatNumber;

/** «49,57 millones», or «344.700» below the million: for Spain and the provinces. */
export const roundPopulation = (people: number) =>
  people >= 1_000_000
    ? `${millionsFmt.format(people / 1_000_000)} millones`
    : formatPopulation(people >= 100_000 ? Math.round(people / 100) * 100 : people);

/** «49,57 millones de personas», «344.700 personas», «1 persona». */
export const peopleText = (people: number) =>
  `${roundPopulation(people)} ${people >= 1_000_000 ? "de personas" : people === 1 ? "persona" : "personas"}`;

export interface PadronFigures {
  /** Last year with a figure. */
  year: number;
  population: number;
  /** Against the year before; null without it. */
  yearChange: number | null;
  yearPercent: number | null;
  /** First year with a figure, and the change since then. */
  since: number;
  sincePercent: number | null;
  /** Year with the most people. */
  peak: { year: number; population: number };
}

const percent = (now: number, before: number) => (now / before - 1) * 100;

/** The figures of a series, or null if it has none. A gap stays a gap. */
export function padronFigures(years: number[], population: PadronSeries): PadronFigures | null {
  const points = population.flatMap((people, i) => (people === null ? [] : [{ year: years[i], population: people }]));
  const last = points.at(-1);
  if (!last) return null;
  const before = points.find((p) => p.year === last.year - 1);
  const first = points[0];
  return {
    ...last,
    yearChange: before ? last.population - before.population : null,
    yearPercent: before ? percent(last.population, before.population) : null,
    since: first.year,
    sincePercent: first === last ? null : percent(last.population, first.population),
    peak: points.reduce((most, p) => (p.population > most.population ? p : most)),
  };
}

export interface SexFigures {
  men: number;
  women: number;
  /** Over the people of the last year; null when the two don't add up to them. */
  menPercent: number | null;
  womenPercent: number | null;
}

/** The men and women among the `people` of the last year; null if the INE gives no figure, never a zero. */
export function sexFigures(people: number | null, sexes: PadronSexes): SexFigures | null {
  if (people === null || !sexes) return null;
  const [men, women] = sexes;
  const share = (part: number) => (men + women === people ? (part / people) * 100 : null);
  return { men, women, menPercent: share(men), womenPercent: share(women) };
}

/** The men and women of a province: the sum of its municipalities, or null if one of them has no figure. */
export function provinceSexes({ municipalities }: PadronProvince): PadronSexes {
  let [men, women] = [0, 0];
  for (const [, population, sexes] of Object.values(municipalities)) {
    if ((population.at(-1) ?? null) === null) continue;
    if (!sexes) return null;
    men += sexes[0];
    women += sexes[1];
  }
  return [men, women];
}

/** Change in percent between the last year and `ago` years before; null if either is missing. */
export function changeSince(years: number[], population: PadronSeries, ago: number): number | null {
  const now = population.at(-1) ?? null;
  const before = population[years.indexOf(years.at(-1)! - ago)] ?? null;
  return now === null || before === null ? null : percent(now, before);
}

export interface PadronProvinceSummary extends PadronPlace {
  code: string;
  name: string;
  slug: string;
}

/** The 52 provinces, in alphabetical order. */
export function padronProvinces(data: Padron): PadronProvinceSummary[] {
  return PROVINCES.filter(({ code }) => data.provinces[code])
    .map(({ code, name }) => ({ code, name, slug: provinceSlug(name), ...data.provinces[code] }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
}

export interface MunicipalityRow {
  code: string;
  name: string;
  population: number;
  /** In percent; null for the municipalities created since then. */
  year: number | null;
  decade: number | null;
}

/** The municipalities of a province with a figure in the last year, the largest first. */
export function municipalityRows({ years, municipalities }: PadronProvince): MunicipalityRow[] {
  return Object.entries(municipalities)
    .flatMap(([code, [name, series]]) => {
      const population = series.at(-1) ?? null;
      if (population === null) return [];
      return [{ code, name, population, year: changeSince(years, series, 1), decade: changeSince(years, series, 10) }];
    })
    .sort((a, b) => b.population - a.population || a.name.localeCompare(b.name, "es"));
}

/** Where the people of the municipalities that no longer exist count now: all four, mergers. */
const MERGED_INTO: Record<string, string> = {
  "15026": "15902", // Cesuras → Oza-Cesuras
  "15063": "15902", // Oza dos Ríos → Oza-Cesuras
  "36011": "36902", // Cerdedo → Cerdedo-Cotobade
  "36012": "36902", // Cotobade → Cerdedo-Cotobade
};

export const mergedInto = (code: string): string | undefined => MERGED_INTO[code];

// ---- Search ----

/** Names in Spanish that the INE doesn't use, for those who search them. */
const OTHER_NAMES: Record<string, string> = {
  "07026": "Ibiza",
  "07032": "Mahón",
  "07040": "Palma de Mallorca",
  "08279": "Tarrasa",
  "12135": "Villarreal",
  "17066": "Figueras",
  "17079": "Gerona",
  "20036": "Fuenterrabía",
  "25120": "Lérida",
  "32054": "Orense",
  "36051": "Sangenjo",
};

const words = (text: string) => normalize(text).split(/[^a-z0-9]+/).filter(Boolean);

/** «La Coruña» has to find «A Coruña»: the articles only count when there is nothing else. */
const ARTICLES = new Set(["el", "la", "los", "las", "l", "els", "les", "es", "sa", "ses", "a", "o", "as", "os"]);

export interface MunicipalityEntry {
  code: string;
  name: string;
  population: number | null;
  /** Each of its names, in words without accents: «Donostia/San Sebastián» has two. */
  names: string[][];
}

export const searchEntries = ({ municipalities }: PadronIndex): MunicipalityEntry[] =>
  municipalities.map(([code, name, population]) => ({
    code,
    name,
    population,
    names: [...name.split("/"), ...(OTHER_NAMES[code] ? [OTHER_NAMES[code]] : [])].map(words),
  }));

const withoutArticle = (name: string[]) => (name.length > 1 && ARTICLES.has(name[0]) ? name.slice(1) : name);

/** 0, the whole name; 1, its start; 2, the start of some of its words; null, nothing. */
function match(name: string[], query: string[]): number | null {
  const own = withoutArticle(name).join(" ");
  const wanted = query.join(" ");
  if (own === wanted) return 0;
  if (own.startsWith(wanted)) return 1;
  return query.every((word) => name.some((w) => w.startsWith(word))) ? 2 : null;
}

/** The municipalities whose name has what is written, without accents: the closest first and then the largest. */
export function searchMunicipalities(entries: MunicipalityEntry[], text: string): MunicipalityEntry[] {
  const all = words(text);
  const query = withoutArticle(all);
  if (query.join("").length < 2) return [];
  return entries
    .flatMap((entry) => {
      const found = entry.names.map((name) => match(name, query)).filter((rank) => rank !== null);
      return found.length ? [{ entry, rank: Math.min(...found) }] : [];
    })
    .sort((a, b) => a.rank - b.rank || (b.entry.population ?? 0) - (a.entry.population ?? 0) || (a.entry.code < b.entry.code ? -1 : 1))
    .map(({ entry }) => entry);
}

// ---- Titles and descriptions ----

const firstShort = (titles: string[]) => titles.find((title) => title.length < MAX_TITLE) ?? titles.at(-1)!;
const firstFitting = (texts: string[]) => texts.find((text) => text.length <= MAX_DESCRIPTION) ?? texts.at(-1)!;

const count = (municipalities: number) => `${formatPopulation(municipalities)} ${municipalities === 1 ? "municipio" : "municipios"}`;

export function padronTitle(data: Padron | undefined): string {
  return data ? `Población de cada municipio de España en ${data.years.at(-1)}` : "Población de cada municipio de España";
}

export function padronDescription(data: Padron | undefined): string {
  if (!data) return "Cuánta gente vive en cada municipio de España y cómo ha cambiado desde 1996, según el padrón del INE.";
  return firstFitting([
    `Busca tu municipio: cuánta gente vive en cada uno de los ${count(data.spain.municipalities)} de España y cómo ha cambiado desde ${data.years[0]}, según el padrón del INE.`,
    `Cuánta gente vive en cada municipio de España y cómo ha cambiado desde ${data.years[0]}, según el padrón del INE.`,
  ]);
}

export function municipalityTitle(name: string, { population, year }: PadronFigures): string {
  const people = `${formatPopulation(population)} ${population === 1 ? "habitante" : "habitantes"}`;
  return firstShort([`Población de ${name}: ${people} en ${year}`, `${name}: ${people} en ${year}`, `Población de ${name}`]);
}

export function municipalityDescription(name: string, province: string, figures: PadronFigures): string {
  const start = `${name} (${province}) tenía ${formatPopulation(figures.population)} ${figures.population === 1 ? "habitante" : "habitantes"} en ${figures.year}`;
  const year = figures.yearPercent === null ? "" : `, ${formatChange(figures.yearPercent)} en un año`;
  return firstFitting([`${start}${year}. Su población año a año desde ${figures.since}, según el padrón del INE.`, `${start}${year}, según el padrón del INE.`, `${start}.`]);
}

/** Ceuta and Melilla are a single municipality: no list to announce. */
export function padronProvinceTitle(name: string, { municipalities, population }: PadronPlace, year: number): string {
  if (municipalities === 1) return `Población de ${name}: ${roundPopulation(population.at(-1)!)} habitantes en ${year}`;
  return firstShort([`Población de ${name} por municipios en ${year}`, `Población de ${name} por municipios`]);
}

export function padronProvinceDescription(name: string, place: PadronPlace, years: number[]): string {
  const figures = padronFigures(years, place.population)!;
  const year = figures.yearPercent === null ? "" : `, ${formatChange(figures.yearPercent)} en un año`;
  if (place.municipalities === 1) return `En ${name} vivían ${peopleText(figures.population)} en ${figures.year}${year}. Año a año desde ${figures.since}, según el padrón del INE.`;
  const start = `En ${name} vivían ${peopleText(figures.population)} en ${figures.year}${year}`;
  return firstFitting([
    `${start}. La población de sus ${count(place.municipalities)}, con su cambio en uno y en diez años, según el INE.`,
    `${start}. La población de sus ${count(place.municipalities)}, según el INE.`,
    `${start}.`,
  ]);
}
