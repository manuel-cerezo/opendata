import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { decode, readPage, buildSnapshot, findProblem, madridTime, number, serialize } from "./ceuta-melilla.mjs";

const page = readPage(decode(readFileSync("scripts/fixtures/ceuta-melilla-2026-12-17.html")));
const snapshot = buildSnapshot(page);
const now = new Date("2026-12-17T09:00:00Z");
const problem = (s, previous) => findProblem(s, previous, now);
const change = (name, values) => ({
  ...snapshot,
  reservoirs: snapshot.reservoirs.map((r) => (r.name === name ? { ...r, ...values } : r)),
});

describe("página del SAIH Guadalquivir", () => {
  it("lee los tres embalses, sin las estaciones meteorológicas", () => {
    expect(page.updated).toBe("2026-12-17T08:20:37+01:00");
    expect(page.reservoirs).toEqual([
      { code: "E99", name: "Renegado", city: "Ceuta", capacity: 1.645, volume: 0.789, percent: 47.94, level: 72.58, maxLevel: 82.1 },
      { code: "E98", name: "Infierno", city: "Ceuta", capacity: 0.599, volume: 0.261, percent: 43.64, level: 52.29, maxLevel: 60 },
      // Its level gauge says «Sin datos»; the volume is still there.
      { code: "B02", name: "Las Adelfas", city: "Melilla", capacity: 0.41, volume: 0.176, percent: 42.86, level: null, maxLevel: 103.7 },
    ]);
    expect(problem(snapshot)).toBeNull();
    expect(JSON.parse(serialize(snapshot))).toEqual(snapshot);
  });

  it("lee las cifras con coma decimal y la hora de verano y de invierno", () => {
    expect(["1,645 hm³", "82,10 m.s.n.m", "1.234,5 hm³", "0 m³/s", "Sin datos", ""].map(number)).toEqual([1.645, 82.1, 1234.5, 0, null, null]);
    expect(madridTime("Actualizados: 1/7/2026 14:05:00")).toBe("2026-07-01T14:05:00+02:00");
    expect(madridTime("Actualizados: 17/12/2026 8:20")).toBe("2026-12-17T08:20:00+01:00");
    expect(madridTime("sin fecha")).toBeNull();
  });

  it("rechaza una página sin hora o sin embalses", () => {
    expect(() => readPage("<html><body>Mantenimiento</body></html>")).toThrow(/hora/);
    const empty = buildSnapshot(readPage('<span id="X_Lbltime">Actualizados: 17/12/2026 8:20:37</span>'));
    expect(problem(empty)).toMatch(/faltan embalses/);
  });

  it("no publica cifras que no cuadran", () => {
    expect(problem(change("Renegado", { volume: null }))).toMatch(/faltan cifras/);
    expect(problem(change("Renegado", { percent: 80 }))).toMatch(/no cuadra/);
    expect(problem(change("Infierno", { volume: 0.9, percent: 150 }))).toMatch(/fuera de rango/);
    expect(problem(change("Las Adelfas", { capacity: 41, volume: 17.6 }))).toMatch(/capacidad/);
    expect(problem({ ...snapshot, updated: "2026-12-18T08:00:00+01:00" })).toMatch(/futura/);
  });

  it("compara con la lectura anterior", () => {
    const later = { ...snapshot, updated: "2026-12-17T09:30:00+01:00" };
    expect(problem(later, snapshot)).toBeNull();
    expect(problem(snapshot, later)).toMatch(/anterior/);
    expect(problem(change("Renegado", { capacity: 1.7, volume: 0.815 }), snapshot)).toMatch(/cambiado la capacidad/);
    const previous = change("Infierno", { volume: 0.02, percent: 3.34 });
    expect(problem(snapshot, previous)).toMatch(/salto/);
  });
});
