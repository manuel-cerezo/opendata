import { describe, expect, it } from "vitest";
import { cleanStations, dedupeRows, describeStationDuplicates, findStationConflictProblem } from "./duplicados.mjs";

/** Una semana de `n` estaciones, cargada con OBJECTID a partir de `order`. */
const week = (date, n, order = 0) =>
  Array.from({ length: n }, (_, i) => ({ id: i + 1, date, order: order + i + 1, rain: 10 + i }));

describe("dedupeRows", () => {
  it("no toca nada si no hay copias", () => {
    const rows = [...week("2026-12-01", 3), ...week("2026-12-08", 3, 10)];
    const result = dedupeRows(rows, ["rain"]);
    expect(result).toEqual({ rows, dropped: 0, dates: [], conflicts: [] });
    expect(findStationConflictProblem(result)).toBeNull();
    expect(describeStationDuplicates("Pluviometros_Total", result)).toEqual([]);
  });

  it("se queda con la última carga de una semana duplicada y dice cuál", () => {
    const fixed = week("2026-12-08", 3, 100);
    fixed[0].rain = 12;
    const result = dedupeRows([...week("2026-12-01", 3), ...week("2026-12-08", 3, 10), ...fixed], ["rain"]);
    expect(result.rows.map((r) => r.order)).toEqual([1, 2, 3, 101, 102, 103]);
    expect(result.dropped).toBe(3);
    expect(result.dates).toEqual(["2026-12-08"]);
    expect(result.conflicts).toEqual([{ id: 1, date: "2026-12-08", field: "rain", kept: 12, dropped: 10 }]);
  });
});

describe("findStationConflictProblem", () => {
  it("tolera que el Ministerio corrija unas pocas estaciones", () => {
    const fixed = week("2026-12-08", 40, 100);
    fixed[0].rain = 99;
    fixed[1].rain = 99;
    expect(findStationConflictProblem(dedupeRows([...week("2026-12-08", 40), ...fixed], ["rain"]))).toBeNull();
  });

  it("no publica si las copias cambian más del 5 % de las estaciones", () => {
    const other = week("2026-12-08", 40, 100).map((r, i) => (i < 3 ? { ...r, rain: null } : r));
    expect(findStationConflictProblem(dedupeRows([...week("2026-12-08", 40), ...other], ["rain"]))).toBe(
      "las copias del 2026-12-08 dan datos distintos en 3 de 40 estaciones",
    );
  });
});

describe("cleanStations", () => {
  it("avisa en el log y devuelve una fila por estación y fecha", () => {
    const log = [];
    const rows = cleanStations("Caudales_Total", [...week("2026-12-08", 2), ...week("2026-12-08", 2, 10)], ["rain"], (line) =>
      log.push(line),
    );
    expect(rows.map((r) => r.order)).toEqual([11, 12]);
    expect(log).toEqual([
      "::warning title=Estaciones duplicadas::Caudales_Total repite 2 filas (2026-12-08). " +
        "Se cuenta un solo dato por estación y fecha: el último que cargó el Ministerio.",
    ]);
  });

  it("lanza un error si no se sabe qué copia es la buena", () => {
    const other = week("2026-12-08", 2, 10).map((r) => ({ ...r, rain: 0 }));
    expect(() => cleanStations("Caudales_Total", [...week("2026-12-08", 2), ...other], ["rain"], () => {})).toThrow(
      /Caudales_Total tiene estaciones repetidas con datos distintos: .* 2 de 2 estaciones/,
    );
  });
});
