import { describe, expect, it } from "vitest";
import { findProblem, toPoints } from "./hipotecas.mjs";

// Como las trae listaSeries: del mes más reciente al más antiguo, el día 1 a las 9:15 o 8:15 UTC.
const raw = {
  serie: "D_1NBAF472",
  codFrecuencia: "M",
  fechas: ["2026-11-01T09:15:00Z", "2026-10-01T08:15:00Z", "1999-01-01T09:15:00Z", "1998-12-01T09:15:00Z"],
  valores: [3.314, 3.239, 3.062, 3.1],
};

describe("toPoints", () => {
  it("da los meses del más antiguo al más reciente, desde 1999", () => {
    expect(toPoints(raw)).toEqual([
      ["1999-01", 3.062],
      ["2026-10", 3.239],
      ["2026-11", 3.314],
    ]);
  });

  it("deja en null lo que no es un número", () => {
    expect(toPoints({ ...raw, valores: [3.314, "_", 3.062, 3.1] })[1]).toEqual(["2026-10", null]);
  });

  it("falla con una serie que no es mensual o que viene descuadrada", () => {
    expect(() => toPoints({ ...raw, codFrecuencia: "D" })).toThrow("no es mensual");
    expect(() => toPoints({ ...raw, valores: [1] })).toThrow("descuadrad");
  });
});

describe("findProblem", () => {
  const good = { D_1NBAF472: [["1999-01", 3.062], ["2026-11", 3.314]] };

  it("acepta una serie razonable", () => {
    expect(findProblem(good, null)).toBeNull();
    expect(findProblem(good, { D_1NBAF472: [["2026-10", 3.2]] })).toBeNull();
  });

  it("rechaza series vacías, recortadas, raras o más viejas que las publicadas", () => {
    expect(findProblem({ X: [["1999-01", null]] }, null)).toMatch("vacía");
    expect(findProblem({ X: [["2003-01", 4.2]] }, null)).toMatch("no empieza en 1999-01");
    expect(findProblem({ X: [["1999-01", 3], ["1999-02", 331.4]] }, null)).toMatch("331.4 %");
    expect(findProblem({ X: [["1999-01", 3], ["1999-01", 3]] }, null)).toMatch("repite");
    expect(findProblem(good, { D_1NBAF472: [["2026-12", 3.3]] })).toMatch("anterior");
  });
});
