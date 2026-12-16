import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { adsByGroup, cipajDescription, cipajTitle, groupOf, longDate, shortDate, typeLabel, type CipajData } from "./cipaj";
import { MAX_TITLE } from "./pagesSeo";
import { fullTitle } from "./useDocumentMeta";

const data: CipajData = JSON.parse(readFileSync("public/data/cipaj.json", "utf8"));

describe("the ads of the CIPAJ", () => {
  it("put each type in its tab, offer and demand together", () => {
    const tabs = Object.fromEntries(data.types.map((t) => [t.title, groupOf(t.title)]));
    expect(tabs["Empleo (oferta)"]).toBe("empleo");
    expect(tabs["Empleo (demanda)"]).toBe("empleo");
    expect(tabs["Clases Particulares (oferta)"]).toBe("clases");
    expect(tabs["Alojamientos (demanda)"]).toBe("alojamiento");
    expect(tabs["Prácticas en Empresas (oferta)"]).toBe("practicas");
    expect(tabs["Compra-Venta (oferta)"]).toBe("compraventa");
    expect(tabs["Voluntariado (oferta)"]).toBe("voluntariado");
    expect(tabs["Gente"]).toBe("otros");
    expect(tabs["Intercambios - compartimos"]).toBe("otros");
  });

  it("leave out the empty tabs", () => {
    const ad = { id: "1", title: "Clases de mates", text: "", type: 4, date: "2026-12-10" };
    expect(adsByGroup({ types: data.types, ads: [ad] }).map((g) => g.slug)).toEqual(["clases"]);
  });

  it("write the types and the dates in plain Spanish", () => {
    expect(typeLabel("Clases Particulares (oferta)")).toBe("Clases particulares (oferta)");
    expect(shortDate("2026-12-07")).toBe("07/12");
    expect(longDate("2026-12-07")).toBe("7 de diciembre de 2026");
  });
});

describe("the title and description for Google", () => {
  const cases = [
    { checked: "2026-12-17", total: 0 },
    { checked: "2026-12-17", total: 1 },
    { checked: "2026-12-17", total: 1234 },
  ];

  it.each(cases)("answer «cipaj anuncios» and fit ($total ads)", (state) => {
    expect(cipajTitle(state)).toMatch(/^Anuncios del CIPAJ Zaragoza/);
    expect(cipajTitle(state)).toContain("17/12");
    expect(fullTitle(cipajTitle(state)).length).toBeLessThan(MAX_TITLE + 1);
    expect(cipajDescription(state).length).toBeLessThanOrEqual(160);
    expect(cipajDescription(state)).toContain("17/12/2026");
  });

  it("do not promise ads when there are none", () => {
    expect(cipajTitle({ checked: "2026-12-17", total: 0 })).not.toMatch(/empleo|clases/);
    expect(cipajDescription({ checked: "2026-12-17", total: 0 })).toMatch(/no publica anuncios/);
    expect(cipajDescription({ checked: "2026-12-17", total: 1 })).toMatch(/^1 anuncio del CIPAJ/);
  });
});
