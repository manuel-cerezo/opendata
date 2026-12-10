import { describe, expect, it } from "vitest";
import { CAPITALS } from "@/constants/capitals";
import map from "@/data/teletextMap.json";
import type { RainForecast } from "./api/lluvia";
import { rainLevel, rainMap, rainyPlaces } from "./rain";

const forecast: RainForecast = {
  days: ["2026-12-10", "2026-12-11", "2026-12-12"],
  provinces: { "28": [0, 0.4, 0.5], "36": [0.2, 12, 30], "15": [0, 0, 8] },
};

describe("rainyPlaces", () => {
  it("ranks the places by rain, with the first wet day, and leaves out drizzle", () => {
    expect(rainyPlaces(forecast)).toEqual([
      { code: "36", name: "Pontevedra", total: 42.2, from: "2026-12-11" },
      { code: "15", name: "A Coruña", total: 8, from: "2026-12-12" },
    ]);
  });

  it("is empty when no rain is expected", () => {
    expect(rainyPlaces({ days: ["2026-12-10"], provinces: { "28": [0] } })).toEqual([]);
  });
});

describe("rainLevel", () => {
  it("goes from dry to wet", () => {
    expect([0, 1, 9.9, 10, 30, 90].map(rainLevel)).toEqual([0, 1, 1, 2, 3, 3]);
  });
});

describe("rainMap", () => {
  it("puts every block of the map in a level", () => {
    const codes = map.rows.flatMap((row) => row.match(/../g)!).filter((code) => code.trim());
    const [dry, light, , heavy] = rainMap(forecast);
    expect(heavy).toHaveLength(codes.filter((c) => c === "36").length);
    expect(light).toHaveLength(codes.filter((c) => c === "15").length);
    expect(dry).toHaveLength(codes.length - heavy.length - light.length);
  });

  it("has a capital for each province, and draws them all", () => {
    const drawn = new Set(map.rows.flatMap((row) => row.match(/../g)!).filter((code) => code.trim()));
    expect(Object.keys(CAPITALS).filter((code) => !drawn.has(code))).toEqual([]);
    expect([...drawn].filter((code) => !CAPITALS[code])).toEqual([]);
  });
});
