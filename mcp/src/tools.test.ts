import { describe, expect, it } from "vitest";
import { INE_INDICATORS } from "@/constants/ineIndicators";
import { PROVINCES } from "@/constants/provinces";
import type { Reservoir } from "@/lib/api/embalses";
import { createLoader, FRESH_MS } from "./data";
import { findProvince, QueryError } from "./names";
import { MAX_ANSWER } from "./server";
import { repoData as load, withData } from "./testing";
import {
  aeropuertos,
  type Answer,
  buscarDatos,
  carburantes,
  embalseBuscar,
  embalsesEstado,
  embalsesHistorico,
  embalsesIslas,
  indicadores,
  ISLANDS,
  lluvia,
  paro,
  QUAKE_DAYS,
  rios,
  sequia,
  STEPS,
  temperatura,
  terremotos,
  trafico,
} from "./tools";

const reservoir = (name: string, more: Partial<Reservoir> = {}): Reservoir => ({
  id: 1, slug: name.toLowerCase(), name, basin: "Tajo", use: "supply", lon: 0, lat: 40, capacity: 100, water: 50,
  weekChange: 1, yearAgo: 40, fiveYearMean: 45, tenYearMean: 55, ...more,
});

describe("every answer", () => {
  /** Each tool with its widest questions: whatever they return has to fit and be cited. */
  const widest: [string, () => Promise<Answer>][] = [
    ["embalses_estado", () => embalsesEstado(load, {})],
    ["embalses_estado, cuenca", () => embalsesEstado(load, { cuenca: "Ebro" })],
    ["embalses_estado, provincia", () => embalsesEstado(load, { provincia: "Cáceres" })],
    ["embalse_buscar", () => embalseBuscar(load, { nombre: "de", limite: 20 })],
    ...STEPS.map((cada): [string, () => Promise<Answer>] => [`embalses_historico, ${cada}`, () => embalsesHistorico(load, { desde: "1988", cada })]),
    ["embalses_islas", () => embalsesIslas(load, {})],
    ["lluvia", () => lluvia(load, {})],
    ["lluvia, zona", () => lluvia(load, { lugar: "Duero" })],
    ["temperatura", () => temperatura(load, {})],
    ["rios", () => rios(load, {})],
    ["rios, cuenca", () => rios(load, { cuenca: "Ebro" })],
    ["sequia", () => sequia(load, {})],
    ["sequia, cuenca", () => sequia(load, { cuenca: "Guadalquivir" })],
    ["carburantes", () => carburantes(load, { dias: 370 })],
    ["carburantes, provincia", () => carburantes(load, { provincia: "Madrid", dias: 370 })],
    ["paro", () => paro(load, { meses: 25 })],
    ["paro, provincia", () => paro(load, { provincia: "Sevilla", meses: 25 })],
    ["trafico", () => trafico(load, {})],
    ["trafico, meses", () => trafico(load, { serie: "meses" })],
    ["trafico, años", () => trafico(load, { provincia: "Madrid", serie: "anos" })],
    ["indicadores", () => indicadores(load, { ultimos: 12 })],
    ...INE_INDICATORS.map(({ id }): [string, () => Promise<Answer>] => [`indicadores, ${id}`, () => indicadores(load, { indicador: id, ultimos: 170 })]),
    ["aeropuertos", () => aeropuertos(load, {})],
    ...QUAKE_DAYS.map((dias): [string, () => Promise<Answer>] => [`terremotos, ${dias}`, () => terremotos(load, { dias, magnitud_minima: 0, limite: 50 })]),
  ];

  it.each(widest)("%s fits and says its source, licence and date", async (_, ask) => {
    const answer = await ask();
    const text = JSON.stringify(answer);
    expect(text.length).toBeLessThan(MAX_ANSWER);
    expect(text).not.toMatch(/NaN|undefined|Infinity/);
    expect(answer.fuentes.length).toBeGreaterThan(0);
    for (const source of answer.fuentes) {
      expect(source).toMatchObject({ organismo: expect.stringMatching(/./), licencia: expect.stringMatching(/./), url: expect.stringMatching(/^https:/), condiciones: expect.stringMatching(/^https:/), fecha_dato: expect.stringMatching(/./) });
    }
    expect(answer.pagina).toMatch(/^https:\/\/opendata\.manuelcerezo\.com\//);
  });

  it("marks as provisional what its publisher says that is", async () => {
    const [provisional] = (await embalsesEstado(load, {})).fuentes;
    expect(provisional).toMatchObject({ provisional: true });
    expect((await trafico(load, {})).fuentes.map((f) => "provisional" in f)).toEqual([true, false]);
  });
});

describe("reservoirs", () => {
  const snapshot = {
    date: "2026-12-22",
    totals: { capacity: 200, water: 100, weekChange: null, yearAgo: 90, fiveYearMean: null, tenYearMean: 80 },
    history: [],
    reservoirs: [reservoir("Uno"), reservoir("Dos", { id: 2, weekChange: null, yearAgo: null })],
    missingReservoirs: [{ id: 3, slug: "tres", name: "Tres", basin: "Tajo", use: "supply", capacity: 10, lastReported: "2026-12-01" }],
  };

  it("leaves the gaps as null and says who is missing", async () => {
    const { datos, avisos } = await embalsesEstado(withData({ embalses: snapshot }), {});
    expect(datos).toMatchObject({ agua_hm3: 100, llenado_pct: 50, cambio_semana_hm3: null, frente_a_hace_un_ano_hm3: 10, frente_a_media_5_anos_hm3: null });
    expect(datos).toMatchObject({ cuencas: [{ cuenca: "Tajo", embalses: 2, cambio_semana_hm3: null }] });
    expect(avisos.join(" ")).toContain("Tres");
  });

  it("says the last date of a reservoir without data, and doesn't give its old water", async () => {
    const answer = await embalseBuscar(withData({ embalses: snapshot }), { nombre: "Tres", limite: 5 });
    expect(answer.datos).toMatchObject({ encontrados: 0, embalses: [] });
    expect(answer.avisos.join(" ")).toContain("el último es del 1/12/2026");
  });

  it("finds one by any of its names", async () => {
    for (const nombre of ["Mequinenza", "embalse de mequinenza", "Mar de Aragón"]) {
      expect((await embalseBuscar(load, { nombre, limite: 5 })).datos).toMatchObject({ embalses: [{ nombre: "Mequinenza", cuenca: "Ebro" }] });
    }
  });

  it("doesn't answer with something else when the name isn't there", async () => {
    await expect(embalseBuscar(load, { nombre: "Atlántida", limite: 5 })).rejects.toThrow(QueryError);
    await expect(embalsesEstado(load, { cuenca: "Cantábrico" })).rejects.toThrow(/más de una cuenca: Cantábrico Oc/);
    await expect(embalsesEstado(load, { provincia: "Las Palmas" })).rejects.toThrow(/embalses_islas/);
    await expect(embalsesEstado(load, { cuenca: "Ebro", provincia: "Huesca" })).rejects.toThrow(/no las dos/);
  });

  const archive = (() => {
    const dates = ["2025-01-07", "2025-01-28", "2025-02-04", "2025-12-30", "2026-01-06"];
    const values = [10, null, 30, 40, 50];
    return { date: dates.at(-1), dates, spain: values, basins: { Tajo: values }, water: { spain: values, basins: { Tajo: values } }, capacity: { spain: values, basins: { Tajo: values } } };
  })();
  const series = async (args: Partial<Parameters<typeof embalsesHistorico>[1]>) =>
    (await embalsesHistorico(withData({ "embalses-historico": archive }), { cada: "semana", ...args })).datos as { serie: { filas: unknown[][] }; minimo: unknown; maximo: unknown };

  it("takes the last bulletin of each month or year, with its gaps", async () => {
    expect((await series({ cada: "mes" })).serie.filas.map((f) => f.slice(0, 2))).toEqual([["2025-01-28", null], ["2025-02-04", 30], ["2025-12-30", 40], ["2026-01-06", 50]]);
    expect((await series({ cada: "ano" })).serie.filas.map((f) => f[0])).toEqual(["2025-12-30", "2026-01-06"]);
  });

  it("accepts years and months as dates, both included", async () => {
    const { serie, minimo, maximo } = await series({ desde: "2025", hasta: "2025" });
    expect(serie.filas).toHaveLength(4);
    expect(minimo).toMatchObject({ llenado_pct: 10 });
    expect(maximo).toMatchObject({ llenado_pct: 40 });
    expect((await series({ hasta: "2025-01" })).serie.filas).toHaveLength(2);
    await expect(series({ desde: "2030" })).rejects.toThrow(/No hay boletines/);
    await expect(series({ desde: "2026", hasta: "2025" })).rejects.toThrow(/posterior/);
  });

  it("only reads and cites the place asked", async () => {
    for (const lugar of ISLANDS) {
      const { datos, fuentes } = await embalsesIslas(load, { lugar });
      expect(Object.keys(datos as object)).toHaveLength(1);
      expect(fuentes).toHaveLength(1);
    }
    const { datos } = await embalsesIslas(load, { lugar: "melilla" });
    expect(datos).toMatchObject({ ceuta_y_melilla: { embalses: [{ ciudad: "Melilla" }] } });
  });
});

describe("the other tools", () => {
  it("keeps a river without data apart from a dry one", async () => {
    const station = (river: string, flow: number | null) => ({ id: 1, river, place: "Aquí", zone: "Tajo", lon: 0, lat: 0, flow, normal: 2, dam: null });
    const answer = await rios(withData({ rios: { date: "2026-12-22", since: 2001, stations: [station("Seco", 0), station("Mudo", null)] } }), { cuenca: "Tajo" });
    expect((answer.datos as { estaciones: { filas: unknown[][] } }).estaciones.filas.map((f) => [f[0], f[3], f[5]])).toEqual([["Seco", 0, 0], ["Mudo", null, null]]);
  });

  it("knows the provinces by their other names", () => {
    expect(["Vizcaya", "la coruña", "Orense", "Baleares", "guipuzcoa", "Lérida"].map((n) => findProvince(n).code)).toEqual(["48", "15", "32", "07", "20", "25"]);
    for (const { name, code } of PROVINCES) expect(findProvince(name).code).toBe(code);
    expect(() => findProvince("Cataluña")).toThrow(/Barcelona/);
  });

  it("gives the rain of a zone and of a station", async () => {
    expect((await lluvia(load, { lugar: "Miño-Sil" })).datos).toMatchObject({ zonas: [{ zona: "Miño - Sil" }] });
    expect((await lluvia(load, { lugar: "Santander" })).datos).toMatchObject({ zonas: [], estaciones: [{ estacion: "Santander" }] });
    await expect(lluvia(load, { lugar: "Marte" })).rejects.toThrow(QueryError);
  });

  it("gives the temperature by capital, province and island", async () => {
    for (const lugar of ["Bilbao", "Vizcaya", "La Palma"]) {
      expect(((await temperatura(load, { lugar })).datos as { lugares: { filas: unknown[] } }).lugares.filas).toHaveLength(1);
    }
  });

  it("gives the cheapest stations only of a province, and as many days as asked", async () => {
    const { datos } = await carburantes(load, { provincia: "Cádiz", dias: 7 });
    expect(datos).toMatchObject({ ambito: "Cádiz", mas_baratas: { gasolina_95: expect.any(Array), diesel: expect.any(Array) } });
    expect((datos as { evolucion: { filas: unknown[] } }).evolucion.filas).toHaveLength(7);
    expect((await carburantes(load, { dias: 0 })).datos).not.toHaveProperty("evolucion");
  });

  it("scales the series that the INE gives in thousands", async () => {
    const { datos } = await indicadores(load, { indicador: "ocupados-activos", ultimos: 1 });
    expect((datos as { serie: { filas: number[][] } }).serie.filas[0][1]).toBeGreaterThan(10_000_000);
  });

  it("says how old the copy of the earthquakes is", async () => {
    const { updated } = await load("terremotos");
    const now = Date.parse(updated) + 8.5 * 86_400_000;
    const { datos, avisos } = await terremotos(load, { dias: 30, magnitud_minima: 3, limite: 5 }, now);
    expect(avisos[0]).toMatch(/^NO es en directo.*hace 8 días/);
    const { mas_recientes } = datos as { mas_recientes: { filas: [string, number][] } };
    expect(mas_recientes.filas.every((f) => f[1] >= 3)).toBe(true);
  });

  it("doesn't give the monthly deaths of a province, which don't exist", async () => {
    await expect(trafico(load, { provincia: "Soria", serie: "meses" })).rejects.toThrow(QueryError);
  });
});

describe("the catalogue", () => {
  const tools = (texto?: string) => (buscarDatos({ texto }).datos as { conjuntos: { herramienta: string }[] }).conjuntos.map((c) => c.herramienta);
  const out = (texto?: string) => (buscarDatos({ texto }).datos as { fuera_de_este_servidor: { pagina: string }[] }).fuera_de_este_servidor;

  it("finds by subject", () => {
    expect(tools("precio de la gasolina")[0]).toBe("carburantes");
    expect(tools("terremoto")).toEqual(["terremotos"]);
    expect(tools("desempleo en España")[0]).toBe("paro");
    expect(tools()).toHaveLength(14);
  });

  it("says what is left out, and where to see it", () => {
    expect(out("euríbor")[0].pagina).toMatch(/\/euribor$/);
    expect(out("electricidad")[0].pagina).toMatch(/\/electricidad$/);
    expect(tools("xyzzy")).toHaveLength(14);
  });
});

describe("the loader", () => {
  it("keeps each file a while, and uses the old copy if it can't be renewed", async () => {
    let time = 0;
    let works = true;
    const asked: string[] = [];
    const read = createLoader(async (path) => {
      asked.push(path);
      return works ? Response.json({ spain: asked.length }) : new Response("", { status: 503 });
    }, () => time);
    expect(await read("trafico")).toEqual({ spain: 1 });
    expect(await read("trafico")).toEqual({ spain: 1 });
    time = FRESH_MS;
    expect(await read("trafico")).toEqual({ spain: 2 });
    works = false;
    time = FRESH_MS * 3;
    expect(await read("trafico")).toEqual({ spain: 2 });
    await expect(read("rios")).rejects.toThrow(/en unos minutos/);
    expect(asked).toEqual(["/data/trafico.json", "/data/trafico.json", "/data/trafico.json", "/data/rios.json"]);
  });
});
