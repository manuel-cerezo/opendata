import { describe, expect, it } from "vitest";
import {
  PACKAGE_ID, KINDS, MIN_ROWS, pickResources, updatedMonth, parseCsv, flowValue, litresPerSecond, readKind,
  buildSnapshot, findProblem, serialize,
} from "./captaciones.mjs";

const base = `https://datos.tenerife.es/ckan/dataset/x/resource`;
const resource = (format, name) => ({ format, name, url: `${base}/${encodeURIComponent(name)}.${format.toLowerCase()}` });
const pkg = (overrides = {}) => ({
  success: true,
  result: {
    name: PACKAGE_ID,
    license_id: "cc-by",
    notes: "Información georreferenciada sobre las obras de captación. Fecha actualización: Agosto 2025",
    resources: [
      resource("GEOPACKAGE", "Pozos de Tenerife"),
      resource("CSV", "Pozos de Tenerife"),
      resource("JSON", "Diccionario de datos de pozos de Tenerife"),
      resource("CSV", "Poligonales de galerías de Tenerife"),
      resource("JSON", "Diccionario de datos de poligonales de galerías de Tenerife"),
      resource("CSV", "Galerías de Tenerife"),
      resource("JSON", "Diccionario de datos de galerías de Tenerife"),
      resource("CSV", "Manantiales de Tenerife"),
      resource("JSON", "Diccionario de datos de manantiales de Tenerife"),
    ],
    ...overrides,
  },
});

const GALLERY_YEARS = [1985, 1991, 1995, 2000, 2005, 2010, 2015, 2020, 2022];
const WELL_YEARS = GALLERY_YEARS.filter((y) => y !== 2005);
const dictionary = (prefix, years) => ({
  tableSchema: {
    columns: [
      { name: "obra_codigo", "dc:description": "Código CIATF de la obra" },
      ...years.map((y) => ({ name: `${prefix}${y}`, "dc:description": `Caudal, año ${y}(litros/segundo) ` })),
    ],
  },
});

/** A CSV like the real one: BOM, quoted decimal commas, a point in the last year, headers with a space. */
function csv(kind, rows, years) {
  const { place, flow } = KINDS[kind];
  const header = ["obra_codigo", "obra_nombre", `${place}_latitud`, `${place}_longitud`, ...years.map((y, i) => `${i > 3 ? " " : ""}${flow}${y}`)];
  const lines = rows.map(([code, lat, lon, ...flows]) =>
    [code, `"NOMBRE, ${code}"`, lat, lon, ...flows.map((v, i) => (v === null ? "" : i === flows.length - 1 ? v.toFixed(1) : `"${String(v).replace(".", ",")}"`))].join(","),
  );
  return `﻿${[header.join(","), ...lines].join("\r\n")}\r\n`;
}

/** n works around Tenerife, each giving `each` l/s in every year. */
function works(kind, n, years, each) {
  const rows = Array.from({ length: n }, (_, i) => [`${kind[0]}${String(i).padStart(5, "0")}`, 28.3 + (i % 20) * 0.01, -16.5 + (i % 30) * 0.01, ...years.map(() => each)]);
  if (!KINDS[kind].flow) return { years: [], rows: rows.map(([code, lat, lon]) => ({ code, lat, lon, flows: [] })) };
  return readKind(kind, csv(kind, rows, years), dictionary(KINDS[kind].flow, years));
}

const sample = () => ({
  galerias: works("galerias", 1100, GALLERY_YEARS, 3),
  pozos: works("pozos", 400, WELL_YEARS, 4),
  manantiales: works("manantiales", 300, [], 0),
});
const meta = { updated: "2025-08", resources: {} };

describe("catálogo de datos.tenerife.es", () => {
  it("encuentra el CSV y el diccionario de cada tipo sin confundir galerías con sus poligonales", () => {
    const resources = pickResources(pkg());
    expect(resources.galerias.csv).toMatch(/Galer%C3%ADas%20de%20Tenerife\.csv$/);
    expect(resources.galerias.dictionary).toMatch(/Diccionario%20de%20datos%20de%20galer%C3%ADas/);
    expect(resources.pozos.csv).toMatch(/Pozos%20de%20Tenerife\.csv$/);
    expect(resources.manantiales.csv).toMatch(/Manantiales/);
  });

  it("no sigue si cambia la licencia, falta un recurso o apunta fuera del portal", () => {
    expect(() => pickResources(pkg({ license_id: "other-closed" }))).toThrow(/licencia/);
    expect(() => pickResources(pkg({ resources: pkg().result.resources.filter((r) => r.name !== "Pozos de Tenerife") }))).toThrow(/pozos/);
    const moved = pkg().result.resources.map((r) => (r.format === "CSV" && r.name === "Manantiales de Tenerife" ? { ...r, url: "https://otro.es/m.csv" } : r));
    expect(() => pickResources(pkg({ resources: moved }))).toThrow(/fuera/);
    expect(() => pickResources({ success: false })).toThrow();
  });

  it("lee el mes de actualización de la descripción", () => {
    expect(updatedMonth(pkg())).toBe("2025-08");
    expect(updatedMonth(pkg({ notes: "Fecha de actualización: septiembre de 2026" }))).toBe("2026-09");
    expect(() => updatedMonth(pkg({ notes: "Sin fecha" }))).toThrow(/actualizó/);
  });
});

describe("CSV del Consejo Insular de Aguas", () => {
  it("separa comillas, comas decimales y saltos CRLF", () => {
    expect(parseCsv('﻿a,b\r\n1,"4,6"\r\n"x ""y""",\n')).toEqual([["a", "b"], ["1", "4,6"], ['x "y"', ""]]);
    expect(() => parseCsv('a\n"sin cerrar')).toThrow(/comillas/);
  });

  it("acepta coma y punto decimal; rechaza miles, negativos y texto", () => {
    expect(["4,6", "3.3", "0", " 12 ", ""].map(flowValue)).toEqual([4.6, 3.3, 0, 12, null]);
    for (const bad of ["1.234,5", "-1", "s/d", "1e3"]) expect(() => flowValue(bad)).toThrow(/no numérico/);
  });

  it("lee las cabeceras con espacios y conserva el hueco de 2005 de los pozos", () => {
    const wells = works("pozos", 3, WELL_YEARS, 2.5);
    expect(wells.years).toEqual(WELL_YEARS);
    expect(wells.rows[0]).toEqual({ code: "p00000", lat: 28.3, lon: -16.5, flows: WELL_YEARS.map(() => 2.5) });
    const galleries = works("galerias", 2, GALLERY_YEARS, 1);
    expect(galleries.years).toContain(2005);
  });

  it("exige que el diccionario dé cada caudal en litros por segundo", () => {
    expect(litresPerSecond(dictionary("caudal_aprovechado_", [1985])).has("caudal_aprovechado_1985")).toBe(true);
    const text = csv("galerias", [["g1", 28.3, -16.5, 1, 2]], [1985, 1991]);
    expect(() => readKind("galerias", text, dictionary("caudal_aprovechado_", [1985]))).toThrow(/litros por segundo/);
    expect(() => readKind("galerias", text, {})).toThrow(/sin columnas/);
  });

  it("rechaza columnas que faltan y filas cortadas", () => {
    const years = [1985];
    const dict = dictionary("caudal_aprovechado_", years);
    expect(() => readKind("galerias", "obra_codigo,bocamina_latitud\r\n1,28\r\n", dict)).toThrow(/bocamina_longitud/);
    const text = csv("galerias", [["g1", 28.3, -16.5, 1]], years).replace(/,1\.0\r\n$/, "\r\n");
    expect(() => readKind("galerias", text, dict)).toThrow(/celdas/);
  });
});

describe("totales y comprobaciones", () => {
  it("suma cada año sin contar las celdas vacías y cuenta las obras con agua", () => {
    const kinds = sample();
    kinds.pozos.rows[0].flows[0] = null;
    kinds.pozos.rows[1].flows[0] = 0;
    const snapshot = buildSnapshot(kinds, meta);
    expect(snapshot.totals.galerias[0]).toEqual({ year: 1985, flow: 3300, working: 1100 });
    expect(snapshot.totals.pozos[0]).toEqual({ year: 1985, flow: 1592, working: 398 });
    expect(snapshot.totals.pozos.map((t) => t.year)).not.toContain(2005);
    expect(snapshot.counts).toEqual({ galerias: 1100, pozos: 400, manantiales: 300 });
    expect(snapshot.points.galerias[0]).toEqual([-16.5, 28.3, 3]);
    expect(snapshot.points.manantiales[0]).toEqual([-16.5, 28.3]);
    expect(snapshot.unit).toBe("l/s");
    expect(snapshot.source).toBe("Consejo Insular de Aguas de Tenerife, datos.tenerife.es (CC BY)");
    expect(findProblem(kinds, snapshot, null)).toBeNull();
    expect(JSON.parse(serialize(snapshot))).toEqual(snapshot);
  });

  it("no publica si faltan filas, años u obras, o si hay obras fuera de la isla", () => {
    const check = (change) => {
      const kinds = sample();
      change(kinds);
      return findProblem(kinds, buildSnapshot(kinds, meta), null);
    };
    expect(check((k) => (k.manantiales.rows.length = MIN_ROWS.manantiales - 1))).toMatch(/manantiales: solo/);
    expect(check((k) => (k.galerias.rows[1].code = k.galerias.rows[0].code))).toMatch(/repetidos/);
    expect(check((k) => (k.pozos.rows[5].lat = 40.4))).toMatch(/fuera de Tenerife/);
    expect(check((k) => (k.pozos.rows[5].lon = 0))).toMatch(/fuera de Tenerife/);
    expect(check((k) => {
      k.galerias.years = k.galerias.years.filter((y) => y !== 2022);
      for (const r of k.galerias.rows) r.flows.pop();
    })).toMatch(/faltan los años 2022/);
    expect(check((k) => (k.pozos.rows[3].flows[2] = 4000))).toMatch(/inverosímil/);
  });

  it("no publica totales inverosímiles: unidades cambiadas o ceros", () => {
    const kinds = sample();
    // Cubic metres per day instead of litres per second.
    for (const r of kinds.galerias.rows) r.flows = r.flows.map((v) => v * 86.4);
    expect(findProblem(kinds, buildSnapshot(kinds, meta), null)).toMatch(/galerias: total de 1985 fuera/);
    const dry = sample();
    for (const r of dry.pozos.rows) r.flows = r.flows.map((v, j) => (j === 0 ? 0 : v));
    expect(findProblem(dry, buildSnapshot(dry, meta), null)).toMatch(/pozos: total de 1985/);
  });

  it("compara con la versión anterior: ni pierde filas ni años, ni reescribe totales", () => {
    const previous = buildSnapshot(sample(), meta);
    const fewer = sample();
    fewer.galerias.rows.length = 1040;
    expect(findProblem(fewer, buildSnapshot(fewer, meta), previous)).toMatch(/faltan filas/);
    const changed = sample();
    for (const r of changed.pozos.rows) r.flows[1] = 5;
    expect(findProblem(changed, buildSnapshot(changed, meta), previous)).toMatch(/pozos: el total de 1991 cambia/);
    const lostYear = structuredClone(previous);
    lostYear.totals.pozos.push({ year: 2024, flow: 1600, working: 400 });
    expect(findProblem(sample(), previous, lostYear)).toMatch(/desaparecen los años 2024/);
    const next = sample();
    for (const r of next.galerias.rows) r.flows[8] = 2.8;
    expect(findProblem(next, buildSnapshot(next, meta), previous)).toBeNull();
  });
});
