import map from "@/data/spainMap.json";
import type { Reservoir } from "./api/embalses";
import { fillPercent } from "./embalses";

/** Size of the map, in its own units (those of every path below). */
export const MAP_WIDTH = map.width;
export const MAP_HEIGHT = map.height;

export const NEIGHBOURS: string = map.neighbours;

export interface ProvinceShape {
  code: string;
  d: string;
  /** Drawn in the inset of the Canary Islands, with its own origin. */
  inset?: boolean;
}

export const PROVINCE_SHAPES: ProvinceShape[] = map.provinces;

/** River basins, named as in the reservoirs. */
export const BASIN_SHAPES: { name: string; d: string }[] = map.basins;

export interface IslandShape {
  /** COD_DEMAR of the MITECO, as in src/lib/islands.ts. */
  code: string;
  d: string;
  /** Middle of its largest piece of land. */
  centre: number[];
  /** Drawn in the inset of the Canary Islands, with its own origin. */
  inset?: boolean;
}

/** River basin districts outside the weekly bulletin: the islands, Ceuta and Melilla. */
export const ISLAND_SHAPES: IslandShape[] = map.islands;

/** The box around a path of the map (absolute moves and relative lines, as the script writes them). */
export function pathBox(d: string): { x: number; y: number; width: number; height: number } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const piece of d.split("M").filter(Boolean)) {
    const [x0, y0, ...steps] = (piece.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    let [x, y] = [x0, y0];
    xs.push(x);
    ys.push(y);
    for (let i = 0; i + 1 < steps.length; i += 2) {
      x += steps[i];
      y += steps[i + 1];
      xs.push(x);
      ys.push(y);
    }
  }
  const [left, top] = [Math.min(...xs), Math.min(...ys)];
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
}

export type Box = ReturnType<typeof pathBox>;

type Point = [x: number, y: number];

const overlaps = (a: Box, b: Box) =>
  a.x <= b.x + b.width && b.x <= a.x + a.width && a.y <= b.y + b.height && b.y <= a.y + a.height;

const inside = (a: Box, b: Box) => a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height;

/** The corners of one piece of a path: an absolute move and relative lines. */
function piecePoints(piece: string): Point[] {
  const [x0, y0, ...steps] = (piece.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  const points: Point[] = [[x0, y0]];
  for (let i = 0; i + 1 < steps.length; i += 2) {
    const [x, y] = points[points.length - 1];
    points.push([x + steps[i], y + steps[i + 1]]);
  }
  return points;
}

/** One side of the box at a time (Sutherland–Hodgman): the land is closed shapes. */
function clipPolygon(points: Point[], box: Box): Point[] {
  const edges: [(p: Point) => boolean, (a: Point, b: Point) => Point][] = [
    [([x]) => x >= box.x, (a, b) => cut(a, b, 0, box.x)],
    [([x]) => x <= box.x + box.width, (a, b) => cut(a, b, 0, box.x + box.width)],
    [([, y]) => y >= box.y, (a, b) => cut(a, b, 1, box.y)],
    [([, y]) => y <= box.y + box.height, (a, b) => cut(a, b, 1, box.y + box.height)],
  ];
  let result = points;
  for (const [keeps, cross] of edges) {
    const input = result;
    result = [];
    input.forEach((point, i) => {
      const previous = input[(i + input.length - 1) % input.length];
      if (keeps(point)) {
        if (!keeps(previous)) result.push(cross(previous, point));
        result.push(point);
      } else if (keeps(previous)) {
        result.push(cross(previous, point));
      }
    });
    if (!result.length) break;
  }
  return result;
}

/** Where the segment a-b crosses the line where coordinate `axis` is `value`. */
function cut(a: Point, b: Point, axis: 0 | 1, value: number): Point {
  const t = (value - a[axis]) / (b[axis] - a[axis]);
  const point: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  point[axis] = value;
  return point;
}

/** Back to the format of the map, to a tenth of a unit. */
function pieceOf(points: Point[]): string {
  const rounded = points.map(([x, y]) => [roundTo(x, 1), roundTo(y, 1)]);
  const lines = rounded.slice(1).map(([x, y], i) => `${roundTo(x - rounded[i][0], 1)} ${roundTo(y - rounded[i][1], 1)}`);
  return `M${rounded[0][0]} ${rounded[0][1]}l${lines.join(" ")}z`;
}

const pieceBoxes = new Map<string, Box>();

/**
 * Only the land inside a box (each piece of a path starts with an absolute move):
 * a corner of the map, without carrying the rest of Spain. The box should go a bit
 * beyond what is seen, so that the cut edges are not drawn.
 */
export function clipPath(d: string, box: Box): string {
  return d
    .split(/(?=M)/)
    .map((piece) => {
      let pieceBox = pieceBoxes.get(piece);
      if (!pieceBox) pieceBoxes.set(piece, (pieceBox = pathBox(piece)));
      if (!overlaps(pieceBox, box)) return "";
      if (inside(pieceBox, box)) return piece;
      const clipped = clipPolygon(piecePoints(piece), box);
      return clipped.length > 2 ? pieceOf(clipped) : "";
    })
    .join("");
}

/** A box grown by `margin` on every side. */
export function grow(box: Box, margin: number): Box {
  return { x: box.x - margin, y: box.y - margin, width: box.width + 2 * margin, height: box.height + 2 * margin };
}

export function project({ lon, lat }: { lon: number; lat: number }): { x: number; y: number } {
  const { lon0, lat0, kx, ky } = map.projection;
  return { x: (lon - lon0) * kx, y: (lat0 - lat) * ky };
}

/** The inset of the Canary Islands, in its own scale (as scripts/generar-mapa.mjs draws it). */
export const CANARY_PROJECTION = { lon0: -18.3, lat0: 29.5, kx: 22, ky: 28 };

/** A point of the Canary Islands in the coordinates of the shapes with `inset`. */
export function projectCanary({ lon, lat }: { lon: number; lat: number }): { x: number; y: number } {
  const { lon0, lat0, kx, ky } = CANARY_PROJECTION;
  return { x: (lon - lon0) * kx, y: (lat0 - lat) * ky };
}

/** A number to so many decimals. */
export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/**
 * A dot to the hundredth of a unit of the map (far below a pixel, even zoomed in):
 * shorter numbers for the prerendered HTML, which carries hundreds of them.
 */
export function roundDot<T extends { x: number; y: number; radius: number; waterRadius?: number }>(dot: T, digits = 2): T {
  const rounded = { ...dot, x: roundTo(dot.x, digits), y: roundTo(dot.y, digits), radius: roundTo(dot.radius, digits) };
  if (dot.waterRadius !== undefined) rounded.waterRadius = roundTo(dot.waterRadius, digits);
  return rounded;
}

export interface ReservoirDot {
  reservoir: Reservoir;
  x: number;
  y: number;
  /** Radius of the outline (the capacity) and of the fill (the water). */
  radius: number;
  waterRadius: number;
}

/** Circles whose areas are to scale, the largest first so that small ones end up on top. */
export function reservoirDots(reservoirs: Reservoir[]): ReservoirDot[] {
  return reservoirs
    .map((reservoir) => {
      const radius = 1.1 + Math.sqrt(reservoir.capacity) * 0.215;
      const full = Math.min(1, fillPercent(reservoir) / 100);
      return roundDot({ reservoir, ...project(reservoir), radius, waterRadius: radius * Math.sqrt(full) });
    })
    .sort((a, b) => b.radius - a.radius);
}

/**
 * The circle a pointer means: the one it is over (the smallest, if several) or
 * else the nearest within `tolerance`.
 */
export function dotAt<D extends { x: number; y: number; radius: number }>(dots: D[], x: number, y: number, tolerance: number): D | null {
  let best: D | null = null;
  let bestGap = tolerance;
  for (const dot of dots) {
    const gap = Math.max(0, Math.hypot(dot.x - x, dot.y - y) - dot.radius);
    // Dots go from large to small, so on a tie the smallest one wins.
    if (gap <= bestGap) {
      best = dot;
      bestGap = gap;
    }
  }
  return best;
}
