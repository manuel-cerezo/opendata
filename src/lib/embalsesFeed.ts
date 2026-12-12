// RSS 2.0 feed with one item per weekly bulletin, written at build time by
// src/prerender.tsx to /embalses/feed.xml. RSS rather than Atom: every reader,
// newsletter and automation service reads it, and it's what people look for.
import type { ReservoirArchive, ReservoirSnapshot } from "./api/embalses";
import { formatVolume, ofBasin } from "./embalses";
import { formatDate } from "./format";

export type { ReservoirArchive } from "./api/embalses";

export const FEED_PATH = "/embalses/feed.xml";
export const FEED_TITLE = "Embalses de España: el boletín de cada semana";
/** Half a year of bulletins. */
export const FEED_WEEKS = 26;

interface Move {
  name: string;
  points: number;
  hm3: number;
}

export interface FeedWeek {
  date: string;
  /** Fill of Spain, 0–100. */
  percent: number;
  /** Change since the previous bulletin, in points; null for the first one. */
  points: number | null;
  /** Change since the previous bulletin, in hm³; null when unknown. */
  hm3: number | null;
  rising: Move | null;
  falling: Move | null;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

/** Rank by hm³, so a small basin cannot win through a large percentage swing. */
function basinMoves(archive: ReservoirArchive, i: number): { rising: Move | null; falling: Move | null } {
  let rising: Move | null = null;
  let falling: Move | null = null;
  for (const [name, values] of Object.entries(archive.basins)) {
    const now = values[i];
    const before = values[i - 1];
    if (now == null || before == null) continue;
    const water = archive.water.basins[name];
    const currentWater = water?.[i];
    const previousWater = water?.[i - 1];
    if (currentWater == null || previousWater == null) continue;
    const points = round1(now - before);
    const hm3 = currentWater - previousWater;
    if (hm3 > 0 && (!rising || hm3 > rising.hm3)) rising = { name, points, hm3 };
    if (hm3 < 0 && (!falling || hm3 < falling.hm3)) falling = { name, points, hm3 };
  }
  return { rising, falling };
}

/** The last bulletins, newest first, with changes from the source volumes. */
export function feedWeeks(archive: ReservoirArchive, snapshot: ReservoirSnapshot, count = FEED_WEEKS): FeedWeek[] {
  if (archive.date !== snapshot.date || archive.water.spain.at(-1) !== snapshot.totals.water) {
    throw new Error("El histórico no coincide con el último boletín");
  }
  const weeks: FeedWeek[] = [];
  for (let i = archive.dates.length - 1; i >= 0 && weeks.length < count; i--) {
    const percent = archive.spain[i];
    if (percent == null) continue;
    const date = archive.dates[i];
    const before = i > 0 ? archive.spain[i - 1] : null;
    const points = before == null ? null : round1(percent - before);
    const water = archive.water.spain[i];
    const previousWater = i > 0 ? archive.water.spain[i - 1] : null;
    const hm3 = water == null || previousWater == null ? null : water - previousWater;
    weeks.push({ date, percent, points, hm3, ...(i > 0 ? basinMoves(archive, i) : { rising: null, falling: null }) });
  }
  return weeks;
}

const decimal = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "57,1 %". */
const percentText = (value: number) => `${decimal.format(value)} %`;

/** "+0,3 puntos", "−1,4 puntos". */
const signedPoints = (points: number) =>
  `${points > 0 ? "+" : points < 0 ? "−" : ""}${decimal.format(Math.abs(points))} ${Math.abs(points) === 1 ? "punto" : "puntos"}`;

function changeText({ points, hm3 }: FeedWeek): string {
  if (points === null) return "";
  if (points === 0 && (hm3 === null || Math.round(hm3) === 0)) return ", lo mismo que la semana anterior";
  const unit = Math.abs(points) === 1 ? "punto" : "puntos";
  const direction = points > 0 ? "más" : "menos";
  const pointsText = points === 0 ? "casi lo mismo que" : `${decimal.format(Math.abs(points))} ${unit} ${direction} que`;
  if (hm3 === null || Math.round(hm3) === 0) return `: ${pointsText} la semana anterior`;
  const volume = `${formatVolume(Math.abs(hm3))} hm³ ${hm3 > 0 ? "más" : "menos"}`;
  return `: ${pointsText} la semana anterior (${volume})`;
}

function movesText({ rising, falling }: FeedWeek): string {
  const move = (m: Move) => `${basinOf(m.name)} (${m.hm3 > 0 ? "+" : "−"}${formatVolume(Math.abs(m.hm3))} hm³; ${signedPoints(m.points)})`;
  const rise = rising && move(rising);
  const fall = falling && move(falling);
  if (rise && fall) return ` La cuenca que más subió fue ${rise} y la que más bajó, ${fall}.`;
  if (fall) return ` Ninguna cuenca subió; la que más bajó fue ${fall}.`;
  if (rise) return ` Ninguna cuenca bajó; la que más subió fue ${rise}.`;
  return "";
}

/** "la del Tajo", "la de la Cuenca Mediterránea Andaluza", "la de Galicia Costa"… */
const basinOf = (name: string) => `la ${ofBasin(name)}`;

export function feedItemTitle(week: FeedWeek): string {
  const change = week.points === null || week.points === 0 ? "" : ` (${signedPoints(week.points)})`;
  return `${formatDate(week.date)}: los embalses, al ${percentText(week.percent)}${change}`;
}

export function feedItemText(week: FeedWeek): string {
  return (
    `El ${formatDate(week.date)} los embalses de España estaban al ${percentText(week.percent)} de su capacidad` +
    `${changeText(week)}.${movesText(week)}` +
    " Datos provisionales del boletín hidrológico semanal del Ministerio para la Transición Ecológica."
  );
}

// Characters XML 1.0 doesn't allow at all, not even escaped.
const INVALID_XML = /[^\u0009\u000A\u000D -퟿-�\u{10000}-\u{10FFFF}]/gu;

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" };

/** Text safe inside an element or an attribute. */
export function escapeXml(text: string): string {
  return text.replace(INVALID_XML, "").replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** An ISO date as RFC 822, the format of RSS: "Tue, 08 Dec 2026 00:00:00 GMT". */
export function rfc822(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new Error(`Fecha no válida: ${date}`);
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${DAYS[d.getUTCDay()]}, ${day} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()} 00:00:00 GMT`;
}

/** Stable per bulletin, whatever its text says. */
export const feedGuid = (siteUrl: string, date: string) => `${siteUrl}/embalses#boletin-${date}`;

export function embalsesFeed(
  archive: ReservoirArchive,
  snapshot: ReservoirSnapshot,
  { siteUrl, count = FEED_WEEKS }: { siteUrl: string; count?: number },
): string {
  const weeks = feedWeeks(archive, snapshot, count);
  if (weeks.length === 0) throw new Error("El histórico de embalses está vacío");
  const page = `${siteUrl}/embalses`;
  const tag = (name: string, text: string) => `<${name}>${escapeXml(text)}</${name}>`;
  const items = weeks.map((week) =>
    [
      "    <item>",
      `      ${tag("title", feedItemTitle(week))}`,
      `      ${tag("link", page)}`,
      `      ${tag("description", feedItemText(week))}`,
      `      ${tag("pubDate", rfc822(week.date))}`,
      `      <guid isPermaLink="false">${escapeXml(feedGuid(siteUrl, week.date))}</guid>`,
      "    </item>",
    ].join("\n"),
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
    "  <channel>",
    `    ${tag("title", FEED_TITLE)}`,
    `    ${tag("link", page)}`,
    `    <atom:link href="${escapeXml(siteUrl + FEED_PATH)}" rel="self" type="application/rss+xml" />`,
    `    ${tag(
      "description",
      "Cuánta agua hay en los embalses de España cada semana, con el cambio desde el boletín anterior y las cuencas que más suben y bajan. Datos provisionales del Ministerio para la Transición Ecológica.",
    )}`,
    "    <language>es-ES</language>",
    `    ${tag("lastBuildDate", rfc822(weeks[0].date))}`,
    ...items,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}
