import { readFileSync } from "node:fs";
import { zipSync, unzipSync, strToU8, strFromU8 } from "fflate";
import { describe, expect, it } from "vitest";
import { discoverWorkbook, readWorkbook, readSheet, buildSnapshot, findProblem, number, serialize } from "./presas-gran-canaria.mjs";

const FILE = "https://www.aguasgrancanaria.com/pdfs/Presas/Volumenes/2026.xlsx";
const bytes = readFileSync("scripts/fixtures/presas-gran-canaria-2026-11.xlsx");
const workbook = readWorkbook(bytes);
const snapshot = buildSnapshot(workbook, { year: 2026, url: FILE });
const now = new Date("2026-12-18T09:00:00Z");
const problem = (s, previous) => findProblem(s, previous, now);
const change = (name, values) => ({
  ...snapshot,
  reservoirs: snapshot.reservoirs.map((r) => (r.name === name ? { ...r, ...values } : r)),
});

describe("Excel de volúmenes del Consejo Insular de Aguas de Gran Canaria", () => {
  it("encuentra el Excel más reciente de la página", () => {
    const html = "<a href=/pdfs/Presas/Volumenes/2025.xlsx>2025</a><a href=/pdfs/Presas/Volumenes/2026.xlsx>2026</a><a href='/pdfs/Presas/Volumenes/2024.pdf'>";
    expect(discoverWorkbook(html)).toEqual({ year: 2026, url: FILE });
    expect(() => discoverWorkbook("<p>En mantenimiento</p>")).toThrow(/Excel/);
  });

  it("lee las siete presas a fin del último mes con datos, sin Soria en el total", () => {
    expect(Object.keys(workbook).sort()).toEqual(["2024", "2025", "2026"]);
    expect(snapshot.month).toBe("2026-11");
    expect(snapshot.reservoirs.map((r) => [r.name, r.volume, r.capacity])).toEqual([
      ["Chira", 2325728, 5640766],
      ["Ayagaures", 1176966, 1849055],
      ["Gambuesa", 1348707, 1348707],
      ["El Mulato", 759685, 759685],
      ["Candelaria", 132627, 396884],
      ["Fataga", 189952, 327894],
      ["Vaquero", 202743, 267041],
    ]);
    // The «VOLUMEN TEÓRICO TOTAL» and «%EMBALSADO TOTAL» of the sheet.
    expect(snapshot.months.at(-1)).toEqual({ month: "2026-11", volume: 6136408, percent: 57.9 });
    expect(snapshot.months.find((m) => m.month === "2025-11")).toEqual({ month: "2025-11", volume: 506550, percent: 4.8 });
    // January 2025 has no reading of El Mulato: that month is left out, not filled in.
    expect(snapshot.months).toHaveLength(34);
    expect(snapshot.months.some((m) => m.month === "2025-01")).toBe(false);
    expect(snapshot.soria).toEqual({ capacity: 13014589, volume: 0, zeroSince: "2024-01", firstMonth: "2024-01" });
    expect(problem(snapshot)).toBeNull();
    expect(JSON.parse(serialize(snapshot))).toEqual(snapshot);
  });

  it("lee cifras con coma decimal y deja fuera porcentajes y textos", () => {
    expect([32, "25,32", "11.8", "0%", " ", "Columna1", undefined].map(number)).toEqual([32, 25.32, 11.8, null, null, null, null]);
    expect(readSheet(workbook["2026"], "2026")["El Mulato"].months[0].height).toBe(25.32);
  });

  it("sin meses en la hoja del año, toma el último de la anterior", () => {
    const empty = Object.fromEntries(Object.entries(workbook["2026"]).filter(([ref]) => !/^[E-P](1\d|2\d|3\d|4\d)$/.test(ref) || /^[E-P][48]$/.test(ref)));
    const january = buildSnapshot({ ...workbook, 2026: empty }, { year: 2026, url: FILE });
    expect(january.month).toBe("2025-12");
    expect(january.months.at(-1).volume).toBe(1268224);
  });

  it("rechaza un Excel sin hojas o con las presas cambiadas", () => {
    const files = unzipSync(bytes);
    const name = "xl/sharedStrings.xml";
    const renamed = zipSync({ ...files, [name]: strToU8(strFromU8(files[name]).replace(">GAMBUESA<", ">GAMBUESA NUEVA<")) });
    expect(() => buildSnapshot(readWorkbook(renamed), { year: 2026, url: FILE })).toThrow(/ningún mes/);
    expect(problem({ ...snapshot, reservoirs: snapshot.reservoirs.slice(1) })).toMatch(/faltan presas/);
    expect(() => readWorkbook(zipSync({ "xl/workbook.xml": strToU8("<workbook>") }))).toThrow();
  });

  it("no publica cifras que no cuadran", () => {
    expect(problem(change("Chira", { volume: null }))).toMatch(/faltan cifras/);
    expect(problem(change("Chira", { volume: 9_000_000 }))).toMatch(/fuera de rango/);
    expect(problem(change("Vaquero", { capacity: 26_704_100 }))).toMatch(/capacidad inverosímil/);
    expect(problem(change("Fataga", { volume: 189_000 }))).toMatch(/serie mensual/);
    expect(problem({ ...snapshot, month: "2027-01" })).toMatch(/futuro/);
  });

  it("compara con el mes ya publicado", () => {
    const before = { ...snapshot, month: "2026-10", reservoirs: snapshot.reservoirs.map((r) => ({ ...r })) };
    expect(problem(snapshot, before)).toBeNull();
    expect(problem(before, snapshot)).toMatch(/anterior/);
    expect(problem(change("Chira", { capacity: 6_000_000 }), snapshot)).toMatch(/cambiado la capacidad/);
    const full = { ...before, reservoirs: before.reservoirs.map((r) => (r.name === "Ayagaures" ? { ...r, volume: r.capacity } : r)) };
    const emptied = { ...snapshot, reservoirs: snapshot.reservoirs.map((r) => (r.name === "Ayagaures" ? { ...r, volume: 10_000 } : r)) };
    emptied.months = [...snapshot.months.slice(0, -1), { ...snapshot.months.at(-1), volume: emptied.reservoirs.reduce((s, r) => s + r.volume, 0) }];
    expect(problem(emptied, full)).toMatch(/bajada inverosímil/);
  });
});
