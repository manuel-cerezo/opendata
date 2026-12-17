import type { Reservoir } from "./api/embalses";
import { normalize } from "./embalses";
import inventory from "@/data/provinciasEmbalses.json";
import { reservoirProvinces } from "./reservoirNames";

/**
 * The reservoirs of the bulletin by province, from src/data/provinciasEmbalses.json
 * (OD-72). Unlike the basins, they don't add up to Spain: a reservoir between two
 * provinces counts whole in both, because the inventory doesn't say how much of
 * its water is in each.
 */
export interface Province {
  name: string;
  slug: string;
  water: number;
  capacity: number;
  reservoirs: Reservoir[];
}

/** «A Coruña» → «a-coruna»: the same in the pages of the reservoirs and of the fuels. */
export const provinceSlug = (name: string) =>
  normalize(name)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Page of a province, by its name: «/embalses/provincia/a-coruna». */
export function provincePath(name: string): string {
  return `/embalses/provincia/${provinceSlug(name)}`;
}

/** The provinces with reservoirs in the bulletin, in alphabetical order; the largest reservoir first in each. */
export function groupByProvince(reservoirs: Reservoir[]): Province[] {
  const provinces = new Map<string, Province>();
  for (const r of reservoirs) {
    for (const name of reservoirProvinces(r.slug)) {
      const province = provinces.get(name) ?? { name, slug: provinceSlug(name), water: 0, capacity: 0, reservoirs: [] };
      province.water += r.water;
      province.capacity += r.capacity;
      province.reservoirs.push(r);
      provinces.set(name, province);
    }
  }
  for (const province of provinces.values()) province.reservoirs.sort((a, b) => b.capacity - a.capacity);
  return [...provinces.values()].sort((a, b) => a.name.localeCompare(b.name, "es"));
}

/** The other provinces a reservoir is in, besides `province`. */
export function otherProvinces(slug: string, province: string): string[] {
  return reservoirProvinces(slug).filter((name) => name !== province);
}

/** The provinces with some reservoir of the inventory: the same 47 that have a page with the bulletin. */
const WITH_RESERVOIRS = new Set(Object.values(inventory.provinces as Record<string, string[]>).flat());

/** Whether /embalses/provincia/… exists for that province. */
export const hasReservoirs = (name: string) => WITH_RESERVOIRS.has(name);
