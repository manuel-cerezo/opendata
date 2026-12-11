import { describe, expect, it } from "vitest";
import type { Groundwater, Piezometer } from "./api/subterraneas";
import { basinText, countLevels, formatMonth, groundwaterByBasin, groundwaterSummary, trendSummary } from "./groundwater";

const piezometer = (code: string, basinCode: string, level: Piezometer["level"], trend: Piezometer["trend"] = null): Piezometer => ({
  code,
  name: null,
  basin: basinCode === "ES020" ? "Duero" : basinCode === "ES010" ? "Miño-Sil" : "Júcar",
  basinCode,
  province: null,
  aquifer: null,
  level,
  trend,
  percentile: null,
  lastMonth: level ? "2026-08" : "2026-05",
});

const stations = [
  piezometer("a", "ES080", "bajo", "baja"),
  piezometer("b", "ES080", "normal", "baja"),
  piezometer("c", "ES080", null),
  piezometer("d", "ES010", "bajo", "sube"),
  piezometer("e", "ES010", "alto", "baja"),
  piezometer("f", "ES020", null),
];
const snapshot: Groundwater = { month: "2026-08", updated: "2026-09-17", since: 1974, stations, history: [] };

describe("groundwater", () => {
  it("counts the levels", () => {
    expect(countLevels(stations)).toEqual({ bajo: 2, normal: 1, alto: 1, none: 2, measured: 4, total: 6 });
  });

  it("groups by basin in the order of the Ministry", () => {
    const basins = groundwaterByBasin(stations);
    expect(basins.map((b) => b.basin)).toEqual(["Miño-Sil", "Duero", "Júcar"]);
    expect(basins[2]).toMatchObject({ bajo: 1, normal: 1, none: 1, measured: 2, lastMonth: "2026-08" });
    expect(basinText(basins[2], "2026-08")).toBe("1 de 2 por debajo (1 sin dato)");
    expect(basinText(basins[1], "2026-08")).toBe("Sin dato desde mayo");
    expect(basinText(basins[1], "2027-01")).toBe("Sin dato desde mayo de 2026");
  });

  it("writes the month and the summaries", () => {
    expect(formatMonth("2026-08")).toBe("agosto de 2026");
    expect(formatMonth("2026-12", false)).toBe("diciembre");
    expect(groundwaterSummary(snapshot)).toBe(
      "En agosto de 2026, 2 de los 4 piezómetros que dieron dato estaban por debajo de lo normal, 1 en lo normal y 1 por encima.",
    );
    expect(trendSummary(stations)).toBe("Frente a los dos meses anteriores, 3 bajaban y uno subía.");
    expect(trendSummary([piezometer("x", "ES080", null)])).toBeNull();
  });
});
