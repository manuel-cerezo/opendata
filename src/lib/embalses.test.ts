import { describe, expect, it } from "vitest";
import type { Reservoir } from "./api/embalses";
import { compareText, formatChange, gaugeMarks, groupByBasin, profileLayout, selectReservoirs } from "./embalses";

function reservoir(name: string, basin: string, water: number, capacity: number): Reservoir {
  return { id: 1, slug: name, name, basin, water, capacity, weekChange: 0, yearAgo: null, tenYearMean: null };
}

const list = [
  reservoir("Alcántara", "Tajo", 45, 100),
  reservoir("Cedillo", "Tajo", 90, 100),
  reservoir("Almendra", "Duero", 30, 50),
];

describe("groupByBasin", () => {
  it("sums each basin and puts the largest first", () => {
    expect(groupByBasin(list).map((b) => [b.name, b.water, b.capacity])).toEqual([
      ["Tajo", 135, 200],
      ["Duero", 30, 50],
    ]);
  });
});

describe("profileLayout", () => {
  const basins = profileLayout(list, 260, 10);

  it("fills the width, with slices proportional to capacity", () => {
    expect(basins.map((b) => [b.x, b.width])).toEqual([
      [0, 200],
      [210, 50],
    ]);
  });
  it("goes from fullest to emptiest within a basin", () => {
    expect(basins[0].slices.map((s) => s.reservoir.name)).toEqual(["Cedillo", "Alcántara"]);
  });
});

describe("selectReservoirs", () => {
  const names = (opts: Parameters<typeof selectReservoirs>[1]) =>
    selectReservoirs(list, opts).map((r) => r.name);

  it("searches without accents or case", () => {
    expect(names({ text: "ALCANTARA" })).toEqual(["Alcántara"]);
  });
  it("filters by basin and sorts by level", () => {
    expect(names({ basin: "Tajo", sort: "empty" })).toEqual(["Alcántara", "Cedillo"]);
  });
});

describe("text", () => {
  it("describes changes", () => {
    expect(formatChange(-370)).toBe("−370 hm³");
    expect(formatChange(1412)).toBe("+1.412 hm³");
    expect(formatChange(0.2)).toBe("igual");
    expect(compareText(-806)).toBe("806 hm³ menos que");
  });
});

describe("gaugeMarks", () => {
  it("sorts the levels and skips the ones without data", () => {
    const marks = gaugeMarks({ ...list[0], yearAgo: 57 });
    expect(marks.map((m) => [m.label, m.percent])).toEqual([
      ["Hace un año", 57],
      ["Ahora", 45],
    ]);
  });
});
