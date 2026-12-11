import { describe, expect, it } from "vitest";
import type { Reservoir } from "./api/embalses";
import {
  basinChanges,
  basinPath,
  byYear,
  compareText,
  comparisonText,
  formatChange,
  groupByBasin,
  groupByUse,
  meanOfYears,
  selectReservoirs,
  storedEnergy,
  weekMovers,
  weekOfYear,
} from "./embalses";

function reservoir(name: string, basin: string, water: number, capacity: number): Reservoir {
  return { id: 1, slug: name, name, basin, use: "supply", lon: 0, lat: 0, water, capacity, weekChange: 0, yearAgo: null, fiveYearMean: null, tenYearMean: null };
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
    expect(basinChanges(groupByBasin(reservoirs)[0])).toEqual({ week: -2, year: 35, fiveYears: null, tenYears: null });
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
    expect(comparisonText({ week: -4, year: 1420, fiveYears: null, tenYears: null })).toBe(
      " Son 4 hm³ menos que la semana anterior y 1.420 hm³ más que hace un año.",
    );
    expect(comparisonText({ week: null, year: 10, fiveYears: 20, tenYears: -30 })).toBe(
      " Son 10 hm³ más que hace un año, 20 hm³ más que la media de los últimos cinco años y 30 hm³ menos que la media de los últimos diez.",
    );
    expect(comparisonText({ week: null, year: null, fiveYears: null, tenYears: null })).toBe("");
  });
});

describe("weekly movers", () => {
  const moving = (name: string, weekChange: number | null, use: Reservoir["use"] = "supply") => ({
    ...reservoir(name, "Tajo", 50, 100),
    id: name.length,
    use,
    weekChange,
  });
  const all = [moving("Sube", 12), moving("Baja mucho", -30), moving("Casi igual", 0.3), moving("Sin dato", null), moving("Baja", -2)];

  it("lists the biggest rises and falls, leaving out what rounds to nothing", () => {
    const { rising, falling } = weekMovers(all, 5);
    expect(rising.map((r) => r.name)).toEqual(["Sube"]);
    expect(falling.map((r) => r.name)).toEqual(["Baja mucho", "Baja"]);
  });
  it("sorts a basin by change with the ones lacking data last", () => {
    expect(selectReservoirs(all, { sort: "rising" }).map((r) => r.name)).toEqual([
      "Sube", "Casi igual", "Baja", "Baja mucho", "Sin dato",
    ]);
    expect(selectReservoirs(all, { sort: "falling" }).at(-1)!.name).toBe("Sin dato");
  });
  it("adds up by use, consumption first", () => {
    const groups = groupByUse([moving("A", 1, "hydro"), moving("B", 2), moving("C", 3)]);
    expect(groups.map((g) => [g.use, g.count, g.water, g.weekChange])).toEqual([
      ["supply", 2, 100, 5],
      ["hydro", 1, 50, 1],
    ]);
  });
});

describe("storedEnergy", () => {
  it("adds up only the reservoirs with power plants", () => {
    const plant = (name: string, energy: number, energyCapacity: number) => ({
      ...reservoir(name, "Duero", 30, 50),
      energy,
      energyCapacity,
    });
    expect(storedEnergy([plant("Almendra", 300, 1000), list[0], plant("Ricobayo", 100, 200)])).toEqual({
      count: 2,
      energy: 400,
      capacity: 1200,
    });
  });
  it("is null where there are none", () => {
    expect(storedEnergy(list)).toBeNull();
  });
});

describe("years on top of each other", () => {
  it("puts each Tuesday in its week of the year", () => {
    expect(weekOfYear("2026-01-06")).toBe(0);
    expect(weekOfYear("2026-01-13")).toBe(1);
    expect(weekOfYear("2024-12-31")).toBe(52);
  });
  it("splits a series by year and averages them", () => {
    const years = byYear(["2024-01-02", "2024-01-09", "2025-01-07"], [40, 41, 50]);
    expect(years.get(2024)!.slice(0, 2)).toEqual([40, 41]);
    expect(years.get(2025)!.slice(0, 2)).toEqual([50, null]);
    expect(meanOfYears([years.get(2024)!, years.get(2025)!]).slice(0, 2)).toEqual([45, null]);
  });
});
