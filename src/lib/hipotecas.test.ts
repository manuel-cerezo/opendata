import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { EURIBOR, MORTGAGE_RATE } from "@/constants/ineIndicators";
import type { MortgageSeries } from "./api/hipotecas";
import { changeText, euriborDescription, euriborTitle, latestReading, recentMonths, shiftPeriod, yearlyAverages } from "./hipotecas";
import { MAX_DESCRIPTION } from "./pagesSeo";

const published: MortgageSeries = JSON.parse(readFileSync("public/data/hipotecas.json", "utf8"));

const data: MortgageSeries = {
  [EURIBOR]: [
    ["2025-11", 2.217],
    ["2025-12", 2.267],
    ["2026-10", 3.239],
    ["2026-11", 3.314],
  ],
  [MORTGAGE_RATE]: [
    ["2025-12", 2.9],
    ["2026-10", 3.236],
    ["2026-11", null],
  ],
};

describe("the Euríbor of each month", () => {
  it("moves between months and years", () => {
    expect(shiftPeriod("2026-11", -1)).toBe("2026-10");
    expect(shiftPeriod("2026-01", -1)).toBe("2025-12");
    expect(shiftPeriod("2026-11", -12)).toBe("2025-11");
  });

  it("takes the last month with a value", () => {
    expect(latestReading(data[MORTGAGE_RATE])).toEqual({ period: "2026-10", value: 3.236 });
    expect(latestReading([])).toBeNull();
  });

  it("says how it changed since the month before and a year before", () => {
    const latest = latestReading(data[EURIBOR])!;
    expect(changeText(data[EURIBOR], latest, -1)).toBe("0,075 puntos más que en octubre");
    expect(changeText(data[EURIBOR], latest, -12)).toBe("1,097 puntos más que en noviembre de 2025");
    expect(changeText(data[EURIBOR], { period: "2026-12", value: 3.314 }, -1)).toBe("lo mismo que en noviembre");
    expect(changeText(data[EURIBOR], { period: "2026-10", value: 3 }, -1)).toBeNull();
  });
});

describe("the title and description of /euribor", () => {
  it("say the last Euríbor and its month", () => {
    expect(euriborTitle(data)).toBe("Euríbor hoy: 3,314 % en noviembre de 2026");
    expect(euriborDescription(data)).toBe(
      "El Euríbor a un año fue del 3,314 % de media en noviembre de 2026, 0,075 puntos más que en octubre. Y el tipo de las hipotecas, mes a mes desde 1999.",
    );
    expect(euriborTitle(undefined)).toBe("Euríbor hoy");
  });

  it("stay around what Google shows, with the published data", () => {
    expect(euriborDescription(published).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    expect(euriborDescription(published)).toMatch(/^El Euríbor a un año fue del /);
  });
});

describe("the tables of /euribor", () => {
  it("list the last months, the newest first, with the rate of the mortgages", () => {
    expect(recentMonths(data, 2)).toEqual([
      { period: "2026-11", euribor: 3.314, mortgage: null },
      { period: "2026-10", euribor: 3.239, mortgage: 3.236 },
    ]);
  });

  it("average each year, the newest first, with its months", () => {
    const [y2026, y2025] = yearlyAverages(data);
    expect(y2026).toMatchObject({ year: "2026", months: 2, mortgage: 3.236 });
    expect(y2026.euribor).toBeCloseTo(3.2765);
    expect(y2025).toMatchObject({ year: "2025", months: 2, mortgage: 2.9 });
  });

  it("go back to 1999 with the published data", () => {
    expect(yearlyAverages(published).at(-1)).toMatchObject({ year: "1999", months: 12 });
  });
});
