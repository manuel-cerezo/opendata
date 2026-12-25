import { TECHNOLOGIES } from "@/constants/broadband";
import { PROVINCES } from "@/constants/provinces";
import type { Broadband, TechnologyLines } from "./api/bandaAncha";
import { MAX_DESCRIPTION, periodText } from "./pagesSeo";

// The contracted lines of fixed broadband, from the CNMC (OD-66). They are neither coverage nor homes
// with internet, and the months of Spain are never mixed with the year of the provinces.

export const BROADBAND_PATH = "/banda-ancha";

const integerFmt = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });
const millionFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const fineMillionFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 18514909 → «18,5 millones». */
export const formatMillions = (lines: number) => `${millionFmt.format(lines / 1e6)} millones`;

/** 18514909 → «18,51», for the table in millions. */
export const formatFineMillions = (lines: number) => fineMillionFmt.format(lines / 1e6);

/** To the nearest thousand: 143121 → «143.000». */
export const formatThousands = (lines: number) => integerFmt.format(Math.round(lines / 1000) * 1000);

/** 91.6 → «92 %». */
export const formatShare = (percent: number) => `${integerFmt.format(percent)} %`;

/** 40.84 → «41». */
export const formatRate = (rate: number) => integerFmt.format(rate);

/** All the lines the source gives. */
export const totalLines = (lines: TechnologyLines) => TECHNOLOGIES.reduce((sum, { key }) => sum + (lines[key] ?? 0), 0);

/** Out of every 100 lines, how many are of that technology; null if the source gives none. */
export function shareOf(lines: TechnologyLines, technology: keyof TechnologyLines): number | null {
  const own = lines[technology];
  return own == null ? null : (own / totalLines(lines)) * 100;
}

export type BroadbandMonth = { month: string } & TechnologyLines;

/** Spain, month by month, oldest first. */
export const broadbandMonths = ({ months, spain }: Broadband): BroadbandMonth[] =>
  months.map((month, i) => ({ month, fibre: spain.fibre[i], adsl: spain.adsl[i], cable: spain.cable[i], other: spain.other[i] }));

/** The December of each year and, after them, the last month. */
export const broadbandYears = (data: Broadband): BroadbandMonth[] =>
  broadbandMonths(data).filter(({ month }, i, all) => month.endsWith("-12") || i === all.length - 1);

/** The first month from which there has always been more fibre than ADSL. */
export function fibreOvertakesAdsl(data: Broadband): string | null {
  const months = broadbandMonths(data);
  const behind = months.map(({ fibre, adsl }) => fibre == null || (adsl != null && adsl >= fibre)).lastIndexOf(true);
  return behind < 0 ? null : (months[behind + 1]?.month ?? null);
}

/** The month with the most ADSL and the last one with any in the source. */
export function adslStory(data: Broadband): { peak: { month: string; lines: number }; last: { month: string; lines: number } } | null {
  const known = broadbandMonths(data).flatMap(({ month, adsl }) => (adsl == null ? [] : [{ month, lines: adsl }]));
  if (!known.length) return null;
  return { peak: known.reduce((a, b) => (b.lines > a.lines ? b : a)), last: known.at(-1)! };
}

export interface BroadbandProvince {
  code: string;
  name: string;
  /** Out of every 100 lines, how many are fibre and how many cable. */
  fibre: number | null;
  cable: number | null;
  /** Lines of any technology per 100 people. */
  rate: number;
  lines: number;
}

const byName = new Intl.Collator("es-ES");

/** Every province in the last year of the source, in alphabetical order. */
export const broadbandProvinces = ({ provinces }: Broadband): BroadbandProvince[] =>
  PROVINCES.flatMap(({ code, name }) => {
    const own = provinces[code];
    if (!own) return [];
    return [{ code, name, fibre: shareOf(own, "fibre"), cable: shareOf(own, "cable"), rate: own.rate, lines: totalLines(own) }];
  }).sort((a, b) => byName.compare(a.name, b.name));

/** All the provinces together: the Spain of their year, not the one of the last month. */
export function provincesTogether({ provinces }: Broadband): { fibre: number; lines: number } {
  const all = Object.values(provinces);
  const lines = all.reduce((sum, p) => sum + totalLines(p), 0);
  return { fibre: (all.reduce((sum, p) => sum + (p.fibre ?? 0), 0) / lines) * 100, lines };
}

/** The provinces where fibre weighs the least and the most. */
export function fibreExtremes(provinces: BroadbandProvince[]): { low: BroadbandProvince; high: BroadbandProvince } | null {
  const sorted = provinces.filter((p) => p.fibre != null).sort((a, b) => a.fibre! - b.fibre!);
  return sorted.length ? { low: sorted[0], high: sorted.at(-1)! } : null;
}

export const broadbandTitle = "Fibra, ADSL y cable en España, por provincia";

const FALLBACK = "Cuántas líneas de internet fijo hay en España, cómo la fibra ha sustituido al ADSL y cómo está cada provincia, con datos de la CNMC.";

export function broadbandDescription(data: Broadband | undefined): string {
  const last = data && broadbandMonths(data).at(-1);
  const share = last && shareOf(last, "fibre");
  if (!last || share == null) return FALLBACK;
  const text = `El ${formatShare(share)} de las líneas de internet fijo de España eran de fibra en ${periodText(last.month)}. Cómo ha sustituido al ADSL y cómo está cada provincia.`;
  return text.length <= MAX_DESCRIPTION ? text : FALLBACK;
}
