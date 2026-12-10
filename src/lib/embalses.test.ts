import { describe, expect, it } from "vitest";
import type { Reservoir } from "./api/embalses";
import { basinChanges, basinPath, compareText, comparisonText, formatChange, groupByBasin, selectReservoirs } from "./embalses";

function reservoir(name: string, basin: string, water: number, capacity: number): Reservoir {
  return { id: 1, slug: name, name, basin, lon: 0, lat: 0, water, capacity, weekChange: 0, yearAgo: null, tenYearMean: null };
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

describe("basins", () => {
  it("have an address without accents", () => {
    expect(basinPath("Cantábrico Occidental")).toBe("/embalses/cuenca/cantabrico-occidental");
    expect(basinPath("Tinto, Odiel y Piedras")).toBe("/embalses/cuenca/tinto-odiel-y-piedras");
  });

  it("add up the changes of their reservoirs, if almost all are known", () => {
    const reservoirs = [
      { ...list[0], weekChange: -3, yearAgo: 0 },
      { ...list[1], weekChange: 1, yearAgo: 100, tenYearMean: 50 },
    ];
    expect(basinChanges(groupByBasin(reservoirs)[0])).toEqual({ week: -2, year: 35, tenYears: null });
  });
});

describe("selectReservoirs", () => {
  const names = (opts: Parameters<typeof selectReservoirs>[1]) =>
    selectReservoirs(list, opts).map((r) => r.name);

  it("searches without accents or case", () => {
    expect(names({ text: "ALCANTARA" })).toEqual(["Alcántara"]);
  });
  it("sorts by level", () => {
    expect(names({ sort: "empty" })).toEqual(["Alcántara", "Almendra", "Cedillo"]);
  });
});

describe("text", () => {
  it("describes changes", () => {
    expect(formatChange(-370)).toBe("−370 hm³");
    expect(formatChange(1412)).toBe("+1.412 hm³");
    expect(formatChange(0.2)).toBe("igual");
    expect(compareText(-806)).toBe("806 hm³ menos que");
    expect(comparisonText({ week: -4, year: 1420, tenYears: null })).toBe(
      " Son 4 hm³ menos que la semana anterior y 1.420 hm³ más que hace un año.",
    );
    expect(comparisonText({ week: null, year: null, tenYears: null })).toBe("");
  });
});
