import type { Reservoir, ReservoirSnapshot } from "./api/embalses";
import { fillPercent, groupByBasin, type Basin } from "./embalses";

/** The pages of the teletext mode. Basins take one page each from FIRST_BASIN on. */
export const FRONT = 200;
export const FIRST_BASIN = 201;
export const BASINS = 220;
export const FULLEST = 221;
export const EMPTIEST = 222;
export const SUBTITLES = 888;

export const ROWS_PER_PAGE = 11;

/** The rankings leave out reservoirs too small to mean much (hm³). */
const MIN_RANKED = 100;

const SHORT_NAMES: Record<string, string> = {
  "Cuenca Mediterránea Andaluza": "Med. Andaluza",
  "Cuencas Internas de Cataluña": "Cataluña",
  "Cuencas Internas del País Vasco": "País Vasco",
  "Cantábrico Occidental": "Cantábrico Occ",
  "Cantábrico Oriental": "Cantábrico Or",
  "Tinto, Odiel y Piedras": "Tinto y Odiel",
  "Guadalete-Barbate": "Guadalete",
};

export interface TeletextBasin {
  page: number;
  name: string;
  percent: number;
}

export type TeletextPage =
  | { kind: "front"; title: string; percent: number; basins: TeletextBasin[] }
  | { kind: "basins"; title: string; percent: number; basins: TeletextBasin[] }
  | {
      kind: "reservoirs";
      title: string;
      percent?: number;
      rows: Reservoir[];
      /** Long lists rotate through several subpages, from 0 on. */
      subpage: number;
      subpages: number;
    }
  | { kind: "subtitles"; title: string }
  | { kind: "missing"; title: string };

const shortName = (basin: Basin) => SHORT_NAMES[basin.name] ?? basin.name;

function reservoirList(title: string, all: Reservoir[], subpage: number, percent?: number): TeletextPage {
  const subpages = Math.ceil(all.length / ROWS_PER_PAGE);
  const current = subpage % subpages;
  const start = current * ROWS_PER_PAGE;
  const rows = all.slice(start, start + ROWS_PER_PAGE);
  return { kind: "reservoirs", title, percent, rows, subpage: current, subpages };
}

/** What to show on page `number`. `subpage` can grow forever: it wraps around. */
export function teletextPage(number: number, snapshot: ReservoirSnapshot, subpage = 0): TeletextPage {
  const groups = groupByBasin(snapshot.reservoirs);
  const total = fillPercent(snapshot.totals);

  const basin = groups[number - FIRST_BASIN];
  if (basin) return reservoirList(shortName(basin), basin.reservoirs, subpage, fillPercent(basin));

  const basins = groups.map((group, i) => ({
    page: FIRST_BASIN + i,
    name: shortName(group),
    percent: fillPercent(group),
  }));

  switch (number) {
    case 100:
    case FRONT:
      return { kind: "front", title: "Embalses", percent: total, basins };
    case BASINS:
      return { kind: "basins", title: "Cuencas", percent: total, basins };
    case FULLEST:
    case EMPTIEST: {
      const sign = number === FULLEST ? -1 : 1;
      const ranking = snapshot.reservoirs
        .filter((r) => r.capacity >= MIN_RANKED)
        .sort((a, b) => sign * (fillPercent(a) - fillPercent(b)))
        .slice(0, ROWS_PER_PAGE);
      return reservoirList(number === FULLEST ? "Los más llenos" : "Los más vacíos", ranking, 0);
    }
    case SUBTITLES:
      return { kind: "subtitles", title: "Subtítulos" };
    default:
      return { kind: "missing", title: `P${number}` };
  }
}

/** Heights, in blocks from 0 to `rows`, of the last `weeks` weeks grouped two by two. */
export function blockGraph(history: ReservoirSnapshot["history"], weeks: number, rows: number): number[] {
  const last = history.slice(-weeks);
  const columns: number[] = [];
  for (let i = 0; i + 1 < last.length; i += 2) {
    columns.push(Math.round(((last[i][1] + last[i + 1][1]) / 200) * rows));
  }
  return columns;
}

// 4×7 blocks per digit, as rows of bits.
const GLYPHS: Record<string, string> = {
  "0": "0110 1001 1001 1001 1001 1001 0110",
  "1": "0010 0110 0010 0010 0010 0010 0111",
  "2": "0110 1001 0001 0010 0100 1000 1111",
  "3": "1110 0001 0001 0110 0001 0001 1110",
  "4": "1001 1001 1001 1111 0001 0001 0001",
  "5": "1111 1000 1110 0001 0001 1001 0110",
  "6": "0110 1000 1000 1110 1001 1001 0110",
  "7": "1111 0001 0010 0010 0100 0100 0100",
  "8": "0110 1001 1001 0110 1001 1001 0110",
  "9": "0110 1001 1001 0111 0001 0001 0110",
  "%": "11001 11001 00010 00100 01000 10011 10011",
};

/** A number drawn with blocks: the cells to fill, and how many columns it takes. */
export function mosaic(text: string): { cells: [x: number, y: number][]; width: number; height: number } {
  const cells: [number, number][] = [];
  let left = 0;
  for (const char of text) {
    const rows = GLYPHS[char]?.split(" ");
    if (!rows) continue;
    rows.forEach((row, y) => {
      [...row].forEach((bit, x) => bit === "1" && cells.push([left + x, y]));
    });
    left += rows[0].length + 1;
  }
  return { cells, width: Math.max(0, left - 1), height: 7 };
}
