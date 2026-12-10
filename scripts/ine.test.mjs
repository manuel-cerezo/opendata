import { describe, expect, it } from "vitest";
import { findProblem, periodCode, serialize, toPoints } from "./ine.mjs";

describe("periodCode", () => {
  it("distingue meses, trimestres y años", () => {
    expect(periodCode(2026, 1)).toBe("2026-01");
    expect(periodCode(2026, 11)).toBe("2026-11");
    expect(periodCode(2026, 19)).toBe("2026-Q1");
    expect(periodCode(2026, 22)).toBe("2026-Q4");
    expect(periodCode(2025, 28)).toBe("2025");
  });

  it("falla con un periodo que no conoce", () => {
    expect(() => periodCode(2026, 25)).toThrow("desconocido");
  });
});

describe("toPoints", () => {
  it("usa el periodo oficial y no la fecha, que en UTC cae en el anterior", () => {
    const noviembre = Date.parse("2026-10-31T23:00:00Z");
    const octubre = Date.parse("2026-09-30T22:00:00Z");
    expect(
      toPoints({
        Data: [
          { Fecha: noviembre, Anyo: 2026, FK_Periodo: 11, Valor: 4.1 },
          { Fecha: octubre, Anyo: 2026, FK_Periodo: 10, Valor: null },
        ],
      }),
    ).toEqual([
      ["2026-10", null],
      ["2026-11", 4.1],
    ]);
  });

  it("admite una respuesta sin datos", () => {
    expect(toPoints({})).toEqual([]);
  });
});

describe("findProblem", () => {
  const series = { IPC: [["2026-10", 4.9], ["2026-11", 4.1]] };

  it("acepta la primera publicación y una más reciente", () => {
    expect(findProblem(series, null)).toBeNull();
    expect(findProblem(series, { IPC: [["2026-10", 4.9]] })).toBeNull();
  });

  it("rechaza series vacías o que retroceden", () => {
    expect(findProblem({ IPC: [] }, null)).toMatch("vacía");
    expect(findProblem(series, { IPC: [["2026-12", 4]] })).toMatch("anterior");
  });
});

it("serialize produce JSON válido", () => {
  const series = { A: [["2025", 1]], B: [["2026-Q1", null]] };
  expect(JSON.parse(serialize(series))).toEqual(series);
});
