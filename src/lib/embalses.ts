import type { Reservoir } from "./api/embalses";

type Volume = Pick<Reservoir, "water" | "capacity">;

/** How full it is, 0–100. */
export function fillPercent({ water, capacity }: Volume): number {
  return capacity > 0 ? (water * 100) / capacity : 0;
}

// "always" so that 1.418 and 31.984 line up (es-ES skips the separator on four digits).
const volumeFmt = new Intl.NumberFormat("es-ES", {
  maximumFractionDigits: 0,
  useGrouping: "always",
} as unknown as Intl.NumberFormatOptions);

export function formatVolume(hm3: number): string {
  return volumeFmt.format(hm3);
}

/** "+12 hm³", "−370 hm³" or "igual". */
export function formatChange(hm3: number): string {
  const rounded = Math.round(hm3);
  if (rounded === 0) return "igual";
  return `${rounded > 0 ? "+" : "−"}${formatVolume(Math.abs(rounded))} hm³`;
}

/** "806 hm³ menos que", "12 hm³ más que" or "lo mismo que", to continue a sentence. */
export function compareText(hm3: number): string {
  const rounded = Math.round(hm3);
  if (rounded === 0) return "lo mismo que";
  return `${formatVolume(Math.abs(rounded))} hm³ ${rounded > 0 ? "más" : "menos"} que`;
}

/** Differences, in hm³, between the water now and at other times. */
export interface Changes {
  week: number | null;
  year: number | null;
  tenYears: number | null;
}

/** " Son 806 hm³ menos que la semana anterior y 12 hm³ más que hace un año.", or nothing. */
export function comparisonText({ week, year, tenYears }: Changes): string {
  const parts = [
    week !== null && `${compareText(week)} la semana anterior`,
    year !== null && `${compareText(year)} hace un año`,
    tenYears !== null && `${compareText(tenYears)} la media de los últimos diez años`,
  ].filter((part) => part !== false);
  return parts.length > 0 ? ` Son ${new Intl.ListFormat("es-ES").format(parts)}.` : "";
}

/** Without accents or case, to compare names. */
export function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

const basinSlug = (name: string) => normalize(name).replace(/[^a-z0-9]+/g, "-");

/** Page of a basin, by its name. */
export function basinPath(name: string): string {
  return `/embalses/cuenca/${basinSlug(name)}`;
}

/** "del Tajo", "de la Cuenca Mediterránea Andaluza"… */
export function ofBasin(name: string): string {
  if (name.startsWith("Cuencas ")) return `de las ${name}`;
  if (name.startsWith("Cuenca ")) return `de la ${name}`;
  return name.startsWith("Galicia") ? `de ${name}` : `del ${name}`;
}

export interface Basin extends Volume {
  name: string;
  slug: string;
  reservoirs: Reservoir[];
}

/** Reservoirs grouped by basin, the largest basin first. */
export function groupByBasin(reservoirs: Reservoir[]): Basin[] {
  const basins = new Map<string, Basin>();
  for (const r of reservoirs) {
    const basin = basins.get(r.basin) ?? {
      name: r.basin,
      slug: basinSlug(r.basin),
      water: 0,
      capacity: 0,
      reservoirs: [],
    };
    basin.water += r.water;
    basin.capacity += r.capacity;
    basin.reservoirs.push(r);
    basins.set(r.basin, basin);
  }
  return [...basins.values()].sort((a, b) => b.capacity - a.capacity);
}

/** Share of a basin that can lack the data of other times without spoiling the sum. */
const MISSING_ALLOWED = 0.01;

export function basinChanges({ reservoirs, capacity }: Basin): Changes {
  const change = (past: (r: Reservoir) => number | null) => {
    let total = 0;
    let missing = 0;
    for (const r of reservoirs) {
      const before = past(r);
      if (before === null) missing += r.capacity;
      else total += r.water - before;
    }
    return missing > capacity * MISSING_ALLOWED ? null : total;
  };
  return {
    week: change((r) => (r.weekChange === null ? null : r.water - r.weekChange)),
    year: change((r) => r.yearAgo),
    tenYears: change((r) => r.tenYearMean),
  };
}

export const SORTS = {
  capacity: "Más grandes",
  full: "Más llenos",
  empty: "Más vacíos",
  name: "Por nombre",
} as const;

export type Sort = keyof typeof SORTS;

export function isSort(value: string | null): value is Sort {
  return value !== null && value in SORTS;
}

const compare: Record<Sort, (a: Reservoir, b: Reservoir) => number> = {
  capacity: (a, b) => b.capacity - a.capacity,
  full: (a, b) => fillPercent(b) - fillPercent(a),
  empty: (a, b) => fillPercent(a) - fillPercent(b),
  name: (a, b) => a.name.localeCompare(b.name, "es"),
};

/** The closest ones to a reservoir, without itself. */
export function nearestReservoirs(to: Reservoir, reservoirs: Reservoir[], count: number): Reservoir[] {
  // At the latitude of Spain, a degree of longitude is about 3/4 of one of latitude.
  const distance = (r: Reservoir) => Math.hypot((r.lon - to.lon) * 0.76, r.lat - to.lat);
  return reservoirs
    .filter((r) => r.id !== to.id)
    .sort((a, b) => distance(a) - distance(b))
    .slice(0, count);
}

export function selectReservoirs(
  reservoirs: Reservoir[],
  { text = "", sort = "capacity" }: { text?: string; sort?: Sort },
): Reservoir[] {
  const needle = normalize(text);
  return reservoirs.filter((r) => normalize(r.name).includes(needle)).sort(compare[sort]);
}
