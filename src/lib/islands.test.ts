import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ReservoirSnapshot } from "./api/embalses";
import { basinPath, groupByBasin } from "./embalses";
import { ISLAND_ZONES, islandBySlug, islandPath } from "./islands";
import { ISLAND_SHAPES } from "./spainMap";

const snapshot: ReservoirSnapshot = JSON.parse(readFileSync("public/data/embalses.json", "utf8"));

describe("ISLAND_ZONES", () => {
  it("are the ten districts drawn on the map", () => {
    expect(ISLAND_ZONES).toHaveLength(10);
    expect(ISLAND_ZONES.map((z) => z.code).sort()).toEqual(ISLAND_SHAPES.map((s) => s.code).sort());
  });

  it("draw the Canary Islands in their inset", () => {
    for (const zone of ISLAND_ZONES) {
      const shape = ISLAND_SHAPES.find((s) => s.code === zone.code);
      expect(Boolean(shape?.inset), zone.name).toBe(zone.group === "canarias");
    }
  });

  it("have their own pages, which no basin of the bulletin takes", () => {
    const basins = groupByBasin(snapshot.reservoirs).map((b) => basinPath(b.name));
    for (const zone of ISLAND_ZONES) {
      expect(basins).not.toContain(islandPath(zone));
      expect(islandBySlug(zone.slug)).toBe(zone);
    }
    expect(islandPath(ISLAND_ZONES.find((z) => z.code === "111")!)).toBe("/embalses/cuenca/islas-baleares");
  });

  it("aren't in the bulletin, so they stay out of the totals", () => {
    const names = new Set(snapshot.reservoirs.map((r) => r.basin));
    for (const zone of ISLAND_ZONES) expect(names.has(zone.name)).toBe(false);
  });
});
