import { describe, expect, it } from "vitest";
import type { Reservoir, ReservoirSnapshot } from "./api/embalses";
import { blockGraph, mosaic, teletextPage, type TeletextPage } from "./teletext";

function reservoir(id: number, basin: string, water: number, capacity: number): Reservoir {
  const name = `Embalse ${id}`;
  return { id, slug: name, name, basin, use: "supply", lon: 0, lat: 0, water, capacity, weekChange: 0, yearAgo: null, fiveYearMean: null, tenYearMean: null };
}

const snapshot: ReservoirSnapshot = {
  date: "2026-12-08",
  totals: { capacity: 2000, water: 1000, weekChange: 0, yearAgo: null, fiveYearMean: null, tenYearMean: null },
  history: [],
  reservoirs: [
    // The largest basin, with enough reservoirs for two subpages.
    ...Array.from({ length: 13 }, (_, i) => reservoir(i, "Tajo", 10 * i, 120)),
    reservoir(100, "Duero", 99, 99),
    reservoir(101, "Duero", 60, 100),
  ],
};

const page = (n: number, subpage?: number) => teletextPage(n, snapshot, subpage);
const rows = (p: TeletextPage) => (p.kind === "reservoirs" ? p.rows.map((r) => r.id) : []);

describe("teletextPage", () => {
  it("opens the front page on 200 and on 100", () => {
    expect(page(200)).toMatchObject({ kind: "front", percent: 50 });
    expect(page(100)).toEqual(page(200));
  });

  it("gives each basin a page, the largest first", () => {
    expect(page(201)).toMatchObject({ kind: "reservoirs", title: "Tajo", subpages: 2 });
    expect(page(202)).toMatchObject({ title: "Duero", subpages: 1 });
    expect(page(203).kind).toBe("missing");
  });

  it("splits long lists into subpages and wraps around", () => {
    expect(rows(page(201, 0))).toHaveLength(11);
    expect(rows(page(201, 1))).toEqual([11, 12]);
    expect(page(201, 2)).toEqual(page(201, 0));
  });

  it("ranks only the reservoirs of 100 hm³ or more", () => {
    expect(rows(page(221))[0]).toBe(12);
    expect(rows(page(222))[0]).toBe(0);
    expect(rows(page(221))).not.toContain(100);
  });

  it("gives the weather forecast on 888", () => {
    expect(page(888).kind).toBe("rain");
  });

  it("says when a page does not exist", () => {
    expect(page(345)).toMatchObject({ kind: "missing", title: "P345" });
  });
});

describe("blockGraph", () => {
  it("draws the mean of every two weeks", () => {
    const history: ReservoirSnapshot["history"] = [["a", 0], ["b", 100], ["c", 50], ["d", 25], ["e", 25]];
    expect(blockGraph(history, 4, 16)).toEqual([12, 4]);
  });
});

describe("mosaic", () => {
  it("puts digits side by side with a gap", () => {
    expect(mosaic("11").width).toBe(9);
    expect(mosaic("1").cells).toContainEqual([2, 0]);
  });
});
