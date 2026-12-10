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

export interface Basin extends Volume {
  name: string;
  reservoirs: Reservoir[];
}

/** Reservoirs grouped by basin, the largest basin first. */
export function groupByBasin(reservoirs: Reservoir[]): Basin[] {
  const basins = new Map<string, Basin>();
  for (const r of reservoirs) {
    const basin = basins.get(r.basin) ?? { name: r.basin, water: 0, capacity: 0, reservoirs: [] };
    basin.water += r.water;
    basin.capacity += r.capacity;
    basin.reservoirs.push(r);
    basins.set(r.basin, basin);
  }
  return [...basins.values()].sort((a, b) => b.capacity - a.capacity);
}

export interface ProfileSlice {
  reservoir: Reservoir;
  x: number;
  width: number;
}

export interface ProfileBasin extends Basin {
  x: number;
  width: number;
  slices: ProfileSlice[];
}

/**
 * Lays the reservoirs out side by side, each as wide as its capacity and, within
 * a basin, from fullest to emptiest. Areas are therefore true to scale.
 */
export function profileLayout(reservoirs: Reservoir[], width: number, gap: number): ProfileBasin[] {
  const basins = groupByBasin(reservoirs);
  const total = basins.reduce((sum, b) => sum + b.capacity, 0);
  const scale = (width - gap * (basins.length - 1)) / total;
  let x = 0;
  return basins.map((basin) => {
    const start = x;
    const slices = [...basin.reservoirs]
      .sort((a, b) => fillPercent(b) - fillPercent(a))
      .map((reservoir) => {
        const slice = { reservoir, x, width: reservoir.capacity * scale };
        x += slice.width;
        return slice;
      });
    const end = x;
    x += gap;
    return { ...basin, x: start, width: end - start, slices };
  });
}

function normalize(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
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

export function selectReservoirs(
  reservoirs: Reservoir[],
  { text = "", basin = "", sort = "capacity" }: { text?: string; basin?: string; sort?: Sort },
): Reservoir[] {
  const needle = normalize(text);
  return reservoirs
    .filter((r) => (!basin || r.basin === basin) && normalize(r.name).includes(needle))
    .sort(compare[sort]);
}

export interface GaugeMark {
  label: string;
  percent: number;
  current: boolean;
}

/** Levels to mark on the gauge, highest first. */
export function gaugeMarks(r: Reservoir): GaugeMark[] {
  const marks: GaugeMark[] = [{ label: "Ahora", percent: fillPercent(r), current: true }];
  const add = (label: string, water: number | null) => {
    if (water !== null) {
      marks.push({ label, percent: fillPercent({ water, capacity: r.capacity }), current: false });
    }
  };
  add("Hace un año", r.yearAgo);
  add("Media de 10 años", r.tenYearMean);
  return marks.sort((a, b) => b.percent - a.percent);
}
