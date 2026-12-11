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

export function project({ lon, lat }: { lon: number; lat: number }): { x: number; y: number } {
  const { lon0, lat0, kx, ky } = map.projection;
  return { x: (lon - lon0) * kx, y: (lat0 - lat) * ky };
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
      return { reservoir, ...project(reservoir), radius, waterRadius: radius * Math.sqrt(full) };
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
