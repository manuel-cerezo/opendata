import type { Reservoir } from "./api/embalses";
import { compareText, fillPercent, formatVolume, ofBasin } from "./embalses";
import { formatDate } from "./format";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";
import { RESERVOIR_NAMES, displayName, listText, otherNames, reservoirProvinces } from "./reservoirNames";

type Volume = Pick<Reservoir, "water" | "capacity">;
/** What names a reservoir: the slug finds its other names (see reservoirNames.ts). */
type Named = Pick<Reservoir, "slug" | "name">;

/**
 * Names that don't go with «Embalse de»: the systems of several lakes of the
 * Pyrenees («Sistema Capdella») and the compound Guadalhorce-Guadalteba, whose
 * name already says what it is.
 */
export function bareName(name: string): boolean {
  return /^sistema /i.test(name) || name === "Guadalhorce-Guadalteba";
}

/** Without «Embalse de» in front: bare names and those that already carry it. */
const standsAlone = (name: string) => bareName(name) || /^embalse/i.test(name);

/** «de Alcántara», «del Ebro». */
function ofReservoir({ slug, name }: Named): string {
  return RESERVOIR_NAMES[slug]?.of ?? `de ${displayName(slug, name)}`;
}

/** «Embalse de Alcántara», «Embalse del Ebro», or the name alone when the article form doesn't fit. */
export function reservoirLabel(r: Named): string {
  return standsAlone(r.name) ? displayName(r.slug, r.name) : `Embalse ${ofReservoir(r)}`;
}

/** «El embalse de Alcántara», to start a sentence: «… está al 45 %». */
export function reservoirSubject(r: Named): string {
  return standsAlone(r.name) ? displayName(r.slug, r.name) : `El embalse ${ofReservoir(r)}`;
}

/** «pantano de Charco Redondo o Las Cogotas»: how else it is called, or null for the bare names. */
export function pantanoNames(r: Named): string | null {
  if (standsAlone(r.name)) return null;
  return listText([`pantano ${ofReservoir(r)}`, ...otherNames(r.slug)], "o");
}

/** «Nivel del embalse de Alcántara», to name the Dataset of its page. */
export function reservoirDatasetName(r: Named): string {
  return standsAlone(r.name) ? `Nivel de ${displayName(r.slug, r.name)}` : `Nivel del embalse ${ofReservoir(r)}`;
}

const percent = (v: Volume) => `${Math.round(fillPercent(v))} %`;

/** The first that fits in the 60 characters that Google shows, or the shortest. */
function firstShort(titles: string[]): string {
  return titles.find((title) => title.length < MAX_TITLE) ?? titles.at(-1)!;
}

/** The first description that fits, or the shortest. */
function firstFitting(descriptions: string[]): string {
  return descriptions.find((text) => text.length <= MAX_DESCRIPTION) ?? descriptions.at(-1)!;
}

/** The page title of the reservoirs of Spain: what is searched first, then the figure. */
export function spainTitle(v: Volume): string {
  return `Embalses y pantanos de España: nivel hoy, al ${percent(v)}`;
}

/** «Cuenca del Ebro», «Cuencas Internas de Cataluña». */
export function basinSubject(name: string): string {
  return /^cuencas? /i.test(name) ? name : `Cuenca ${ofBasin(name)}`;
}

/**
 * The page title of a basin, for «cuenca del Ebro» and «nivel de los
 * embalses del Ebro»: «Cuenca del Ebro: nivel de los embalses hoy, al 48 %».
 * Shorter for the long names, before Google cuts them.
 */
export function basinTitle(name: string, v: Volume): string {
  const subject = basinSubject(name);
  return firstShort([
    `${subject}: nivel de los embalses hoy, al ${percent(v)}`,
    `${subject}: embalses hoy, al ${percent(v)}`,
    `${subject}: al ${percent(v)}`,
  ]);
}

/**
 * The page title of a reservoir, for what people search: «nivel pantano X»,
 * «X hoy», «embalse de X». «Embalse de Charco Redondo: nivel del pantano hoy,
 * al 55 %», shorter for the long names.
 */
export function reservoirTitle(r: Named & Volume): string {
  const label = reservoirLabel(r);
  const figure = `al ${percent(r)}`;
  return firstShort([
    `${label}: ${bareName(r.name) ? "nivel de los embalses" : "nivel del pantano"} hoy, ${figure}`,
    `${label}: nivel hoy, ${figure}`,
    `${label} hoy: ${figure}`,
    `${label}: ${figure}`,
  ]);
}

/** «370 hm³ menos que la semana anterior» or, without this week's data, against a year ago. */
function changeText(week: number | null, year: number | null): string {
  if (week !== null) return `${compareText(week)} la semana anterior`;
  if (year !== null) return `${compareText(year)} hace un año`;
  return "";
}

/** The description of /embalses: figure, date of the bulletin and the week's change. */
export function spainDescription(
  { date, totals }: { date: string; totals: Volume & { weekChange: number | null; yearAgo: number | null } },
): string {
  const change = changeText(
    totals.weekChange,
    totals.yearAgo === null ? null : totals.water - totals.yearAgo,
  );
  return (
    `Embalses y pantanos de España al ${percent(totals)}: guardaban ` +
    `${formatVolume(totals.water)} de ${formatVolume(totals.capacity)} hm³ el ${formatDate(date)}` +
    (change ? `, ${change}.` : ".")
  );
}

export interface BasinMeta {
  name: string;
  water: number;
  capacity: number;
  /** hm³ against last week, null when too much of the basin is missing. */
  week: number | null;
  /** hm³ against a year ago, null when too much of the basin is missing. */
  year: number | null;
  date: string;
}

/** «de la cuenca del Ebro», «de las Cuencas Internas de Cataluña». */
function ofBasinArea(name: string): string {
  return /^cuencas? /i.test(name) ? ofBasin(name) : `de la cuenca ${ofBasin(name)}`;
}

/** The description of a basin page: figure, date of the bulletin and the week's change. */
export function basinDescription(basin: BasinMeta): string {
  const change = changeText(basin.week, basin.year);
  const figures = `${formatVolume(basin.water)} de ${formatVolume(basin.capacity)} hm³`;
  const start = `Los embalses y pantanos ${ofBasinArea(basin.name)} estaban al ${percent(basin)} el ${formatDate(basin.date)}`;
  return firstFitting([
    `${start}: ${figures}${change ? `, ${change}` : ""}. Nivel de cada embalse.`,
    `${start}: ${figures}${change ? `, ${change}` : ""}.`,
    `${start}: ${figures}.`,
  ]);
}

/**
 * The description of a reservoir page, for «nivel pantano X» and «X hoy»:
 * «El pantano de Charco Redondo (Cádiz) estaba al 55 % el 8 de diciembre de
 * 2026: 45 de 82 hm³, 1 hm³ menos que la semana anterior. Nivel e historia.»
 * What doesn't fit goes, from the end: the tail, other names, the province.
 */
export function reservoirDescription(r: Reservoir, date: string): string {
  const { slug, name, water, capacity, weekChange, yearAgo } = r;
  const change = changeText(weekChange, yearAgo === null ? null : water - yearAgo);
  const subject = standsAlone(name) ? displayName(slug, name) : `El pantano ${ofReservoir(r)}`;
  const aka = otherNames(slug);
  const provinces = reservoirProvinces(slug);
  const where = (withAka: boolean, withProvince: boolean) => {
    const inside = [withAka && aka.length ? listText(aka, "o") : "", withProvince ? listText(provinces) : ""];
    const text = inside.filter(Boolean).join(", en ");
    return text ? ` (${text})` : "";
  };
  const sentence = (withAka: boolean, withProvince: boolean, withChange: boolean) =>
    `${subject}${where(withAka, withProvince)} estaba al ${percent(r)} el ${formatDate(date)}: ` +
    `${formatVolume(water)} de ${formatVolume(capacity)} hm³${withChange && change ? `, ${change}` : ""}.`;
  return firstFitting([
    `${sentence(true, true, true)} Su nivel cada semana y su historia.`,
    sentence(true, true, true),
    sentence(false, true, true),
    sentence(false, false, true),
    sentence(false, false, false),
  ]);
}

/**
 * The page title of a province, for «pantanos de Cádiz», «embalses de Cádiz» and
 * «nivel pantanos Cádiz»: «Embalses de Cádiz: nivel de los pantanos hoy, al 45 %».
 */
export function provinceTitle(name: string, v: Volume): string {
  return firstShort([
    `Embalses de ${name}: nivel de los pantanos hoy, al ${percent(v)}`,
    `Embalses de ${name}: nivel hoy, al ${percent(v)}`,
    `Embalses de ${name}: al ${percent(v)}`,
  ]);
}

export interface ProvinceMeta extends BasinMeta {
  /** How many reservoirs of the bulletin are in it. */
  count: number;
}

/** The description of a province page: figure, date of the bulletin, the week's change and how many reservoirs. */
export function provinceDescription(province: ProvinceMeta): string {
  const change = changeText(province.week, province.year);
  const figures = `${formatVolume(province.water)} de ${formatVolume(province.capacity)} hm³`;
  const start = `Los embalses y pantanos de ${province.name} estaban al ${percent(province)} el ${formatDate(province.date)}`;
  const tail = province.count === 1 ? "Nivel de su embalse." : `Nivel de sus ${province.count} embalses.`;
  return firstFitting([
    `${start}: ${figures}${change ? `, ${change}` : ""}. ${tail}`,
    `${start}: ${figures}. ${tail}`,
    `${start}: ${figures}${change ? `, ${change}` : ""}.`,
    `${start}: ${figures}.`,
  ]);
}
