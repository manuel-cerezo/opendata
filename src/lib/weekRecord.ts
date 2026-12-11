// Is this week's water a record for the time of year? The same date of each
// earlier year since 1988, from the weekly archive of Spain or of a basin.

/**
 * Days on each side of the same date that still count as "this week" in an
 * earlier year. The bulletin falls on a different day each year (and some
 * weeks are missing), so each earlier year is given its lowest value in that
 * fortnight to compare with a low, and its highest to compare with a high:
 * a record is never due to comparing with a slightly different date.
 */
export const TOLERANCE_DAYS = 7;
/** With fewer earlier years than this a record means little: say nothing. */
const MIN_YEARS = 10;
/** «La más baja desde 2014» only if that was at least this many years ago. */
const MIN_SPAN = 10;
/** «La 5.ª más baja» at most; further down it is not news. */
const MAX_RANK = 5;

const DAY = 86_400_000;

export interface YearValue {
  year: number;
  /** How full, 0–100. */
  percent: number;
}

export interface WeekRecord {
  /** Lowest or highest for this time of year. */
  kind: "low" | "high";
  /** ISO date of this week. */
  date: string;
  percent: number;
  /** Years compared, this one included. */
  years: number;
  /** First year with data for this time of year. */
  firstYear: number;
  /** 1 when no earlier year was as low (or as high). */
  rank: number;
  /** Latest earlier year that was as low (or as high) or more; null for a record. */
  since: YearValue | null;
  /** The lowest (or highest) of the earlier years: the record until now. */
  previous: YearValue;
}

const time = (date: string) => Date.parse(`${date}T00:00:00Z`);

/**
 * How the last week of a series stands against the same week of every earlier
 * year. Null when the last week has no data or there are too few years.
 */
export function weekRecord(dates: string[], values: (number | null)[]): WeekRecord | null {
  const last = dates.length - 1;
  const percent = values[last];
  if (last < 0 || percent === null || percent === undefined) return null;
  const date = dates[last];
  const day = new Date(time(date));
  const year = day.getUTCFullYear();

  const points = dates
    .map((d, i) => ({ t: time(d), v: values[i] }))
    .filter((p): p is { t: number; v: number } => p.v !== null && p.v !== undefined);

  // Lowest and highest of each earlier year around the same date. A window
  // near New Year takes in the end of the year before or the start of the next.
  const earlier: { year: number; low: number; high: number }[] = [];
  for (let y = Number(dates[0].slice(0, 4)); y < year; y++) {
    // 29 February becomes 1 March in other years, within the tolerance.
    const anchor = Date.UTC(y, day.getUTCMonth(), day.getUTCDate());
    const near = points.filter((p) => Math.abs(p.t - anchor) <= TOLERANCE_DAYS * DAY).map((p) => p.v);
    if (near.length > 0) earlier.push({ year: y, low: Math.min(...near), high: Math.max(...near) });
  }
  if (earlier.length < MIN_YEARS) return null;

  const standing = (kind: "low" | "high") => {
    const value = (e: (typeof earlier)[number]) => (kind === "low" ? e.low : e.high);
    // A tie is not a record: the earlier year was just as low.
    const beats = (v: number) => (kind === "low" ? v <= percent : v >= percent);
    const beaten = earlier.filter((e) => beats(value(e)));
    const best = earlier.reduce((a, e) => (kind === "low" ? value(e) <= value(a) : value(e) >= value(a)) ? e : a);
    const latest = beaten.at(-1);
    return {
      kind,
      date,
      percent,
      years: earlier.length + 1,
      firstYear: earlier[0].year,
      rank: beaten.length + 1,
      since: latest ? { year: latest.year, percent: value(latest) } : null,
      previous: { year: best.year, percent: value(best) },
    };
  };
  const low = standing("low");
  const high = standing("high");
  return high.rank < low.rank ? high : low;
}

/** What is worth saying: a record, the most in many years, or near the top. */
function headline(record: WeekRecord): "record" | "since" | "rank" | null {
  if (record.rank === 1) return "record";
  const year = Number(record.date.slice(0, 4));
  if (record.since && year - record.since.year >= MIN_SPAN) return "since";
  return record.rank <= MAX_RANK ? "rank" : null;
}

const MONTHS = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** «principios de diciembre», «mediados de marzo», «finales de julio». */
export function timeOfYear(date: string): string {
  const day = Number(date.slice(8, 10));
  const part = day <= 10 ? "principios" : day <= 20 ? "mediados" : "finales";
  return `${part} de ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
}

const oneDecimal = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

/** Rounded, unless it would look the same as this week's: then with one decimal. */
const pct = (value: number, now: number) =>
  // A non-breaking space keeps the figure and its unit on the same line.
  `${Math.round(value) === Math.round(now) ? oneDecimal.format(value) : Math.round(value)}\u00a0%`;

/** One sentence for the reader, or null when the week is nothing special. */
export function recordText(record: WeekRecord | null): string | null {
  if (!record) return null;
  const kind = headline(record);
  if (!kind) return null;
  const word = record.kind === "low" ? "baja" : "alta";
  const when = timeOfYear(record.date);
  if (kind === "record") {
    const until = record.kind === "low" ? "mínimo" : "máximo";
    return (
      `Es la reserva más ${word} para ${when} desde que hay datos, en ${record.firstYear}. ` +
      `El ${until} anterior para esta época era de ${record.previous.year}, con el ${pct(record.previous.percent, record.percent)}.`
    );
  }
  if (kind === "since") {
    return `Es la reserva más ${word} para ${when} desde ${record.since!.year}, cuando estaba al ${pct(record.since!.percent, record.percent)}.`;
  }
  return `Es la ${record.rank}.ª reserva más ${word} para ${when} de los ${record.years} años con datos.`;
}

/** Earlier year that the sentence names, to pick out in the chart; null if none. */
export function recordYear(record: WeekRecord | null): number | null {
  if (!record) return null;
  const kind = headline(record);
  if (kind === "record") return record.previous.year;
  return kind === "since" ? record.since!.year : null;
}
