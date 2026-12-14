import type { Reservoir } from "./api/embalses";
import { compareText, fillPercent, formatVolume, ofBasin } from "./embalses";
import { formatDate } from "./format";
import { MAX_TITLE } from "./pagesSeo";

type Volume = Pick<Reservoir, "water" | "capacity">;

/**
 * Names that don't go with «Embalse de»: the systems of several lakes of the
 * Pyrenees («Sistema Capdella») and the compound Guadalhorce-Guadalteba, whose
 * name already says what it is.
 */
export function bareName(name: string): boolean {
  return /^sistema /i.test(name) || name === "Guadalhorce-Guadalteba";
}

/** «Embalse de Alcántara», or the name alone when the article form doesn't fit. */
export function reservoirLabel(name: string): string {
  return bareName(name) || /^embalse/i.test(name) ? name : `Embalse de ${name}`;
}

/** «Nivel del embalse de Alcántara», to name the Dataset of its page. */
export function reservoirDatasetName(name: string): string {
  return bareName(name) || /^embalse/i.test(name) ? `Nivel de ${name}` : `Nivel del embalse de ${name}`;
}

/** The page title of the reservoirs of Spain: what is searched first, then the figure. */
export function spainTitle(v: Volume): string {
  return `Embalses de España hoy: al ${Math.round(fillPercent(v))} %`;
}

/** The page title of a basin: what is searched first, then the figure. */
export function basinTitle(name: string, v: Volume): string {
  return withFigure(`Embalses ${ofBasin(name)}`, v);
}

/** The page title of a reservoir: what is searched first, then the figure. */
export function reservoirTitle({ name, water, capacity }: { name: string } & Volume): string {
  return withFigure(reservoirLabel(name), { water, capacity });
}

/**
 * «Embalses del Tajo hoy: al 52 %». Without «hoy» when the title would reach
 * 60 characters, where Google cuts it («Embalses de las Cuencas Internas del
 * País Vasco: al 62 %»).
 */
function withFigure(subject: string, v: Volume): string {
  const figure = `al ${Math.round(fillPercent(v))} %`;
  const title = `${subject} hoy: ${figure}`;
  return title.length < MAX_TITLE ? title : `${subject}: ${figure}`;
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
    `Embalses y pantanos de España al ${Math.round(fillPercent(totals))} %: guardaban ` +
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

/** The description of a basin page: figure, date of the bulletin and the week's change. */
export function basinDescription(basin: BasinMeta): string {
  const change = changeText(basin.week, basin.year);
  return (
    `Los embalses ${ofBasin(basin.name)} guardaban ${formatVolume(basin.water)} de ` +
    `${formatVolume(basin.capacity)} hm³ el ${formatDate(basin.date)}` +
    (change ? `, ${change}.` : ". Nivel de cada embalse de la cuenca.")
  );
}

/** The description of a reservoir page: figure, date of the bulletin and the week's change. */
export function reservoirDescription(
  { name, water, capacity, weekChange, yearAgo }: Reservoir,
  date: string,
): string {
  const change = changeText(weekChange, yearAgo === null ? null : water - yearAgo);
  const subject = bareName(name) || /^embalse/i.test(name) ? name : `El pantano de ${name}`;
  return (
    `${subject} guardaba ${formatVolume(water)} de ${formatVolume(capacity)} hm³ el ${formatDate(date)}` +
    (change ? `, ${change}.` : ".") +
    " Su nivel y su historia desde 1988."
  );
}
