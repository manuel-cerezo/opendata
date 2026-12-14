import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AIRPORTS,
  apiUrl,
  buildSnapshot,
  findProblem,
  firstMonth,
  mergeResponses,
  parseResponse,
  pickMonth,
  plainName,
  serialize,
  shiftMonth,
} from "./aeropuertos.mjs";

const FIXED = { freq: "M", unit: "PAS", tra_meas: "PAS_BRD", schedule: "TOTAL", tra_cov: "TOTAL" };

/** Una respuesta JSON-stat como la de Eurostat: `data[código][mes]`, con valores en un índice plano. */
function response(data, { updated = "2026-12-03T23:00:00+0100", extra = { FR_LFPG: {} } } = {}) {
  const airports = Object.keys({ ...data, ...extra });
  const months = [...new Set(Object.values(data).flatMap(Object.keys))].sort();
  const id = ["freq", "unit", "tra_meas", "rep_airp", "schedule", "tra_cov", "time"];
  const one = (code) => ({ category: { index: { [code]: 0 } } });
  const value = {};
  airports.forEach((code, a) =>
    months.forEach((month, t) => {
      const v = data[code]?.[month];
      if (v !== undefined) value[String(a * months.length + t)] = v;
    }),
  );
  return {
    id,
    size: [1, 1, 1, airports.length, 1, 1, months.length],
    updated,
    value,
    dimension: {
      freq: one("M"),
      unit: one("PAS"),
      tra_meas: one("PAS_BRD"),
      schedule: one("TOTAL"),
      tra_cov: one("TOTAL"),
      rep_airp: {
        category: {
          index: Object.fromEntries(airports.map((code, i) => [code, i])),
          label: Object.fromEntries(airports.map((code) => [code, `${code} airport`])),
        },
      },
      time: { category: { index: Object.fromEntries(months.map((m, i) => [m, i])) } },
    },
  };
}

/** Los 34 aeropuertos de 2026: Madrid con 6 millones y el resto con menos. */
const CODES = JSON.parse(readFileSync("public/data/aeropuertos.json", "utf8")).airports.map((a) => a.code);
function months(values) {
  return Object.fromEntries(CODES.map((code, i) => [`ES_${code}`, values(code, i)]));
}
const full = (now, before = now) => ({ "2025-05": before, "2025-06": before, "2026-05": now, "2026-06": now });

function airportsOf(pass = (code) => (code === "LEMD" ? 6_000_000 : code === "LEBL" ? 5_000_000 : 600_000)) {
  return response(months((code) => full(pass(code), Math.round(pass(code) / 1.04))));
}

describe("meses", () => {
  it("cuenta meses hacia atrás y hacia delante", () => {
    expect(shiftMonth("2026-06", 12)).toBe("2025-06");
    expect(shiftMonth("2026-01", 1)).toBe("2025-12");
    expect(shiftMonth("2025-12", -1)).toBe("2026-01");
    expect(firstMonth("2026-12-14")).toBe("2024-10");
  });

  it("pide una sola medida, con los filtros fijos", () => {
    const url = new URL(apiUrl({ time: "2026-06" }));
    expect(url.pathname).toMatch(/\/avia_paoa$/);
    expect(Object.fromEntries(url.searchParams)).toEqual({ ...FIXED, time: "2026-06" });
  });
});

describe("parseResponse", () => {
  it("lee los aeropuertos españoles del índice plano, sin los de otros países", () => {
    const { values, labels, updated } = parseResponse(
      response({ ES_LEMD: { "2026-05": 6, "2026-06": 7 }, ES_LEBL: { "2026-06": 5 }, ES_OTH: { "2026-06": 1 } }),
    );
    expect(updated).toBe("2026-12-03");
    expect([...values.keys()]).toEqual(["LEMD", "LEBL"]);
    expect(values.get("LEMD")).toEqual(new Map([["2026-05", 6], ["2026-06", 7]]));
    expect(values.get("LEBL")).toEqual(new Map([["2026-06", 5]]));
    expect(labels.LEMD).toBe("ES_LEMD airport");
  });

  it("rechaza otra medida u otro formato", () => {
    const other = response({ ES_LEMD: { "2026-06": 6 } });
    other.dimension.tra_meas = { category: { index: { PAS_CRD: 0 } } };
    expect(() => parseResponse(other)).toThrow(/tra_meas/);
    expect(() => parseResponse({})).toThrow(/JSON-stat/);
    expect(() => parseResponse(response({ ES_LEMD: { "2026-06": "6" } }))).toThrow(/no es un número/);
  });

  it("junta las respuestas de varios meses", () => {
    const merged = mergeResponses([
      parseResponse(response({ ES_LEMD: { "2026-05": 6 } }, { updated: "2026-12-01" })),
      parseResponse(response({ ES_LEMD: { "2026-06": 7 } }, { updated: "2026-12-03" })),
    ]);
    expect(merged.values.get("LEMD")).toEqual(new Map([["2026-05", 6], ["2026-06", 7]]));
    expect(merged.updated).toBe("2026-12-03");
  });
});

describe("pickMonth", () => {
  it("toma el último mes en el que están todos los aeropuertos", () => {
    const data = months((code) => ({ ...full(100), ...(code === "LEMD" ? { "2026-07": 100 } : {}) }));
    data["ES_LEMD"]["2025-07"] = 100;
    data["ES_LEBL"]["2025-07"] = 100;
    // Julio solo trae Madrid: falta Barcelona, que dio dato en junio y hace un año.
    expect(pickMonth(parseResponse(response(data)).values)).toBe("2026-06");
  });

  it("no considera completo un mes si desaparece un aeropuerto conocido", () => {
    const data = months(() => full(100));
    delete data.ES_LEMH["2026-06"];
    expect(pickMonth(parseResponse(response(data)).values)).toBe("2026-05");
    delete data.ES_LEMH["2026-05"];
    delete data.ES_LEMH["2026-06"];
    expect(pickMonth(parseResponse(response(data)).values)).toBeNull();
  });

  it("espera también a los aeropuertos nuevos sin dato hace un año", () => {
    const data = months(() => full(100));
    data.ES_LEZZ = { "2026-05": 200 };
    expect(pickMonth(parseResponse(response(data)).values)).toBe("2026-05");
  });

  it("no elige un mes parcial aunque no haya datos del mes anterior", () => {
    const data = months(() => full(100));
    data.ES_LEMD["2026-08"] = 100;
    data.ES_LEMD["2025-08"] = 100;
    expect(pickMonth(parseResponse(response(data)).values)).toBe("2026-06");
  });

  it("sin el mismo mes del año anterior, no hay mes", () => {
    expect(pickMonth(parseResponse(response({ ES_LEMD: { "2026-06": 1 } })).values)).toBeNull();
  });
});

describe("buildSnapshot", () => {
  it("guarda cada aeropuerto con el mismo mes del año anterior y la variación", () => {
    const series = parseResponse(
      response({
        ES_LEMD: { "2025-06": 5_820_426, "2026-06": 6_078_216 },
        ES_LEVD: { "2025-06": 3102, "2026-06": 9026 },
        ES_LEZZ: { "2026-06": 500 },
      }),
    );
    const { snapshot, unknown } = buildSnapshot(series, "2026-06");
    expect(snapshot.month).toBe("2026-06");
    expect(snapshot.previousMonth).toBe("2025-06");
    expect(snapshot.source).toMatchObject({ name: "Eurostat", dataset: "avia_paoa", measure: "PAS_BRD", license: "CC BY 4.0" });
    expect(snapshot.airports[0]).toEqual({
      code: "LEMD",
      name: "Madrid-Barajas",
      lon: -3.5722,
      lat: 40.4934,
      passengers: 6_078_216,
      previous: 5_820_426,
      change: 4.43,
    });
    expect(snapshot.airports[1]).toMatchObject({ code: "LEVD", change: 190.97 });
    // Uno que no está en la lista: en la tabla, sin coordenadas.
    expect(unknown).toEqual(["LEZZ"]);
    expect(snapshot.airports[2]).toMatchObject({ code: "LEZZ", name: "Es_lezz", lon: null, lat: null, previous: null, change: null });
    // La variación del total, solo con los que se pueden comparar.
    expect(snapshot.total).toEqual({ passengers: 6_087_742, previous: 5_823_528, change: 4.53 });
  });

  it("hace legible el nombre de Eurostat", () => {
    expect(plainName("SEVE BALLESTEROS-SANTANDER airport")).toBe("Seve Ballesteros-Santander");
    expect(plainName("MADRID/CUATRO VIENTOS airport")).toBe("Madrid/Cuatro Vientos");
  });
});

describe("findProblem", () => {
  const snapshotOf = (json) => {
    const series = parseResponse(json);
    return buildSnapshot(series, "2026-06").snapshot;
  };
  const good = snapshotOf(airportsOf());

  it("publica un mes normal", () => {
    expect(findProblem(good, null)).toBeNull();
    expect(findProblem(good, good)).toBeNull();
  });

  it("no publica sin Madrid o Barcelona", () => {
    const json = airportsOf();
    delete json.dimension.rep_airp.category.index.ES_LEMD;
    expect(findProblem(snapshotOf(json), good)).toMatch(/LEMD/);
  });

  it("no publica con muchos menos aeropuertos que antes", () => {
    const fewer = { ...good, airports: good.airports.slice(0, 31) };
    expect(findProblem(fewer, good)).toMatch(/31 aeropuertos y antes había 34/);
    expect(findProblem({ ...good, airports: good.airports.slice(0, 20) }, null)).toMatch(/solo hay 20/);
  });

  it("no publica un valor que se dispara", () => {
    const wild = snapshotOf(airportsOf((code) => (code === "LEMD" ? 6_000_000 : code === "LEBL" ? 50_000_000 : 600_000)));
    expect(findProblem(wild, good)).toMatch(/LEBL/);
    const jump = snapshotOf(response(months((code) => full(code === "LEBL" ? 9_000_000 : code === "LEMD" ? 6_000_000 : 600_000, code === "LEBL" ? 5_000_000 : 600_000))));
    expect(findProblem(jump, good)).toMatch(/LEBL pasa de 5000000 a 9000000/);
  });

  it("deja que un aeropuerto pequeño crezca mucho con una ruta nueva", () => {
    const small = structuredClone(good);
    const last = small.airports.at(-1);
    Object.assign(last, { passengers: 9026, previous: 3102, change: 190.97 });
    expect(findProblem(small, good)).toBeNull();
  });

  it("no vuelve a un mes anterior ni publica sin fecha", () => {
    expect(findProblem(good, { ...good, month: "2026-07" })).toMatch(/anterior/);
    expect(findProblem({ ...good, updated: null }, null)).toMatch(/cuándo/);
  });

  it("rechaza cifras negativas o fraccionarias del año anterior", () => {
    for (const previous of [-1, 0.5, NaN]) {
      const bad = structuredClone(good);
      bad.airports[0].previous = previous;
      expect(findProblem(bad, good)).toMatch(/tenía/);
    }
  });
});

describe("el fichero publicado", () => {
  const published = JSON.parse(readFileSync("public/data/aeropuertos.json", "utf8"));

  it("pasa sus propias comprobaciones y se escribe igual", () => {
    expect(findProblem(published, null)).toBeNull();
    expect(serialize(published)).toBe(readFileSync("public/data/aeropuertos.json", "utf8"));
  });

  it("tiene coordenadas para cada aeropuerto", () => {
    for (const airport of published.airports) {
      expect(airport.lon, airport.code).not.toBeNull();
      expect(AIRPORTS[airport.code], airport.code).toBeDefined();
    }
  });
});
