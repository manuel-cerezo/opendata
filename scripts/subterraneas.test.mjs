import { describe, expect, it } from "vitest";
import {
  HISTORY_MONTHS,
  buildGroundwater,
  findProblem,
  levelOf,
  monthOf,
  parseLevel,
  parseTrend,
  percentRank,
  previousMonth,
  serialize,
  stationName,
} from "./subterraneas.mjs";

/** Diez cuencas con cinco piezómetros cada una. */
const BASINS = ["ES010", "ES018", "ES020", "ES030", "ES040", "ES050", "ES060", "ES070", "ES080", "ES091"];

/**
 * Serie mensual desde octubre de 2015 hasta agosto de 2026 (131 medidas) que
 * sube de 1 en 1: la última es la más alta. `last` cambia la de agosto de 2026.
 */
function measuresOf(code, last) {
  const rows = [];
  let value = 0;
  for (let year = 2015; year <= 2025; year++) {
    for (const month of [10, 11, 12, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
      if (year === 2025 && month === 9) break;
      rows.push({ code, hydroYear: `${year}-${year + 1}`, month, value: value++ });
    }
  }
  if (last !== undefined) rows.at(-1).value = last;
  return rows;
}

/** 50 piezómetros: todos con la última medida en lo más alto salvo los que diga `situation`. */
function sample({ situation = () => "Nivel alto", last = () => undefined } = {}) {
  const stations = [];
  const measures = [];
  BASINS.forEach((basinCode, b) => {
    for (let i = 0; i < 5; i++) {
      const code = `${b}.${i}`;
      stations.push({
        code: ` ${code} `,
        name: `  Pozo   ${code} `,
        basin: `Cuenca ${b}`,
        basinCode,
        province: "Teruel",
        aquifer: "Alto Jiloca",
        situation: situation(code),
        evolution: "ascendente",
      });
      measures.push(...measuresOf(code, last(code)));
    }
  });
  return { stations, measures };
}

const build = (options) => {
  const { stations, measures } = sample(options);
  return buildGroundwater(stations, measures, "2026-09-17");
};

describe("lecturas del Ministerio", () => {
  it("entiende la situación y la evolución", () => {
    expect(parseLevel("Nivel bajo")).toBe("bajo");
    expect(parseLevel(" Nivel normal ")).toBe("normal");
    expect(parseLevel("Sin dato")).toBeNull();
    expect(() => parseLevel("Nivel crítico")).toThrow();
    expect(parseTrend("descendente")).toBe("baja");
    expect(parseTrend("estable")).toBe("estable");
    expect(parseTrend("Sin dato")).toBeNull();
  });

  it("quita el código del inventario del nombre", () => {
    expect(stationName("131030002 Chozas de Abajo")).toBe("Chozas de Abajo");
    expect(stationName("Orce V")).toBe("Orce V");
    expect(stationName("  ")).toBeNull();
  });

  it("saca el mes natural del año hidrológico", () => {
    expect(monthOf("2025-2026", 10)).toBe("2025-10");
    expect(monthOf("2025-2026", 8)).toBe("2026-08");
    expect(() => monthOf("2025-2027", 8)).toThrow();
    expect(previousMonth("2026-01")).toBe("2025-12");
    expect(previousMonth("2026-08", 12)).toBe("2025-08");
    expect(previousMonth("2025-12", -2)).toBe("2026-02");
  });
});

describe("la regla del percentil", () => {
  it("calcula como PERCENTRANK.INC", () => {
    expect(percentRank([1, 2, 3, 4, 5], 1)).toBe(0);
    expect(percentRank([1, 2, 3, 4, 5], 5)).toBe(100);
    expect(percentRank([1, 2, 3, 4, 5], 3)).toBe(50);
    expect(percentRank([1], 1)).toBeNull();
  });

  it("corta en 30 y 70", () => {
    expect(levelOf(29.9)).toBe("bajo");
    expect(levelOf(30)).toBe("normal");
    expect(levelOf(70)).toBe("normal");
    expect(levelOf(70.5)).toBe("alto");
    expect(levelOf(null)).toBeNull();
  });
});

describe("buildGroundwater", () => {
  it("toma la situación del Ministerio y el mes de la serie", () => {
    const snapshot = build();
    expect(snapshot.month).toBe("2026-08");
    expect(snapshot.since).toBe(2015);
    expect(snapshot.stations).toHaveLength(50);
    expect(snapshot.stations[0]).toEqual({
      code: "0.0",
      name: "Pozo 0.0",
      basin: "Cuenca 0",
      basinCode: "ES010",
      province: "Teruel",
      aquifer: "Alto Jiloca",
      level: "alto",
      trend: "sube",
      percentile: 100,
      lastMonth: "2026-08",
    });
  });

  it("cuenta cómo estaban los meses anteriores con la serie de cada momento", () => {
    const { history } = build();
    expect(history).toHaveLength(HISTORY_MONTHS);
    // Cada mes es el más alto hasta entonces: todos altos...
    expect(history.at(-1)).toEqual(["2026-08", 0, 0, 50, 0]);
    // ...salvo cuando aún no había bastantes medidas.
    expect(history[0][0]).toBe("2021-09");
    expect(history.find(([m]) => m === "2020-09")).toBeUndefined();
    expect(history[0]).toEqual(["2021-09", 0, 0, 50, 0]);
  });

  it("deja sin percentil al que no midió ese mes", () => {
    const { stations, measures } = sample({ situation: (code) => (code === "0.0" ? "Sin dato" : "Nivel alto") });
    const snapshot = buildGroundwater(
      stations,
      measures.filter((m) => !(m.code === "0.0" && m.hydroYear === "2025-2026" && m.month === 8)),
      "2026-09-17",
    );
    expect(snapshot.stations[0]).toMatchObject({ level: null, percentile: null, lastMonth: "2026-07" });
    expect(snapshot.history.at(-1)).toEqual(["2026-08", 0, 0, 49, 1]);
  });
});

describe("findProblem", () => {
  it("publica un dato coherente", () => {
    expect(findProblem(build(), null)).toBeNull();
    // Unos bajos y otros altos, si cuadran con la serie.
    const edge = build({ situation: (c) => (c === "0.0" ? "Nivel alto" : "Nivel bajo"), last: (c) => (c === "0.0" ? undefined : -1) });
    expect(findProblem(edge, null)).toBeNull();
  });

  it("no publica si la situación no sale de la serie", () => {
    const wrong = build({ situation: (c) => (c.endsWith(".0") ? "Nivel bajo" : "Nivel alto") });
    expect(findProblem(wrong, null)).toMatch(/no cuadra/);
  });

  it("no publica si faltan piezómetros, datos o cuencas", () => {
    const snapshot = build();
    expect(findProblem({ ...snapshot, stations: snapshot.stations.slice(0, 40) }, null)).toMatch(/solo hay 40/);
    const empty = snapshot.stations.map((s, i) => (i < 25 ? { ...s, level: null, percentile: null } : s));
    expect(findProblem({ ...snapshot, stations: empty }, null)).toMatch(/solo 25 piezómetros tienen dato/);
    const oneBasin = snapshot.stations.map((s) => ({ ...s, basinCode: "ES010" }));
    expect(findProblem({ ...snapshot, stations: oneBasin }, null)).toBe("faltan cuencas");
    expect(findProblem({ ...snapshot, month: null }, null)).toMatch(/no hay medidas/);
  });

  it("no publica un dato viejo ni con fechas que no casan", () => {
    const snapshot = build();
    expect(findProblem(snapshot, { month: "2026-09" })).toMatch(/anterior/);
    expect(findProblem({ ...snapshot, updated: "2027-03-01" }, null)).toMatch(/no casa/);
  });
});

describe("serialize", () => {
  it("escribe un piezómetro y un mes por línea", () => {
    const snapshot = build();
    const text = serialize(snapshot);
    expect(JSON.parse(text)).toEqual(snapshot);
    expect(text.split("\n")).toHaveLength(snapshot.stations.length + HISTORY_MONTHS + 10);
  });
});
