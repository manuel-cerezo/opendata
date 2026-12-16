import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ReservoirSnapshot } from "./api/embalses";
import { groupByBasin } from "./embalses";
import { groupByProvince, otherProvinces, provincePath } from "./provincias";

const snapshot: ReservoirSnapshot = JSON.parse(readFileSync("public/data/embalses.json", "utf8"));
const provinces = groupByProvince(snapshot.reservoirs);
const byName = (name: string) => provinces.find((p) => p.name === name)!;

describe("provincePath", () => {
  it("writes the name without accents, spaces or articles that break it", () => {
    expect(provincePath("Cádiz")).toBe("/embalses/provincia/cadiz");
    expect(provincePath("A Coruña")).toBe("/embalses/provincia/a-coruna");
    expect(provincePath("Ciudad Real")).toBe("/embalses/provincia/ciudad-real");
    expect(provincePath("Álava")).toBe("/embalses/provincia/alava");
  });
});

describe("groupByProvince", () => {
  it("has every province with reservoirs in the bulletin, each once, in alphabetical order", () => {
    expect(provinces.length).toBeGreaterThan(40);
    const slugs = provinces.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const names = provinces.map((p) => p.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, "es")));
  });

  it("adds up the water and capacity of its reservoirs, the largest first", () => {
    for (const p of provinces) {
      expect(p.water, p.name).toBeCloseTo(p.reservoirs.reduce((sum, r) => sum + r.water, 0));
      expect(p.capacity, p.name).toBeCloseTo(p.reservoirs.reduce((sum, r) => sum + r.capacity, 0));
      const capacities = p.reservoirs.map((r) => r.capacity);
      expect(capacities, p.name).toEqual([...capacities].sort((a, b) => b - a));
    }
  });

  it("counts a reservoir between two provinces in both, so they add up to more than the basins", () => {
    expect(byName("Huesca").reservoirs.map((r) => r.slug)).toContain("mequinenza");
    expect(byName("Zaragoza").reservoirs.map((r) => r.slug)).toContain("mequinenza");
    expect(otherProvinces("mequinenza", "Huesca")).toEqual(["Zaragoza"]);
    const provincesCapacity = provinces.reduce((sum, p) => sum + p.capacity, 0);
    const basinsCapacity = groupByBasin(snapshot.reservoirs).reduce((sum, b) => sum + b.capacity, 0);
    expect(provincesCapacity).toBeGreaterThan(basinsCapacity);
  });
});
