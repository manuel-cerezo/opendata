import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ISLANDS, buildSnapshot, cellValue, findProblem, findSheets, modifiedDay, parseSheet, serialize } from "./agua-canarias.mjs";

/**
 * Páginas reales del apartado 2.3 de tres fichas del informe de 2023, leídas con
 * scripts/pdf.mjs: Gran Canaria (con «ND»), Tenerife (la tabla de desalinización
 * sigue en la página siguiente, con otro margen) y La Palma (con notas al pie).
 */
const pages = JSON.parse(readFileSync("scripts/fixtures/agua-canarias-2023.json", "utf8"));
const published = () => JSON.parse(readFileSync("public/data/agua-canarias.json", "utf8"));

const DIR = "/content/dam/miteco/es/agua/temas/planificacion-hidrologica/";
const FILES = ["16-BAL_2023", "17-GCA-2023", "18-FUE_2023", "19-LAN%202023", "20-TEN_2023", "21-PAL_2023", "22-GOM_2023", "23-HIE_2023"];
const page = (files = FILES) =>
  `<p>MEMORIA del Informe de seguimiento. Año 2023 (Avance)</p>${files.map((f) => `<a href="${DIR}${f}.pdf">${f}</a>`).join("")}`;

describe("findSheets", () => {
  it("encuentra la ficha de cada isla, con sus tres formas de escribir el nombre", () => {
    const { report, draft, sheets } = findSheets(page());
    expect(report).toBe(2023);
    expect(draft).toBe(true);
    expect(Object.keys(sheets)).toEqual(Object.keys(ISLANDS));
    expect(sheets.lanzarote).toBe(`https://www.miteco.gob.es${DIR}19-LAN%202023.pdf`);
    expect(sheets["gran-canaria"]).toBe(`https://www.miteco.gob.es${DIR}17-GCA-2023.pdf`);
  });

  it("no sigue si falta una isla o se mezclan ediciones", () => {
    expect(() => findSheets(page(FILES.slice(0, -1)))).toThrow("el-hierro");
    expect(() => findSheets(page([...FILES.slice(0, -1), "23-HIE_2024"]))).toThrow("ediciones distintas");
  });
});

describe("cellValue", () => {
  it("lee cifras y deja los huecos como null, nunca como cero", () => {
    expect(cellValue("12,74")).toBe(12.74);
    expect(cellValue("0")).toBe(0);
    expect(cellValue("2,17(3)")).toBe(2.17);
    expect(cellValue("-")).toBeNull();
    expect(cellValue("-(2)")).toBeNull();
    expect(cellValue("ND")).toBeNull();
  });

  it("no toma por celda lo que no lo es", () => {
    for (const text of ["(1)", "18/19", "Año", "2.3.1", "-: Sin datos."]) expect(cellValue(text)).toBeUndefined();
  });
});

describe("parseSheet", () => {
  const years = ["2018-19", "2019-20", "2020-21", "2021-22", "2022-23"];

  it("lee la tabla de Tenerife, partida entre dos páginas", () => {
    expect(parseSheet(pages.tenerife, "TENERIFE")).toEqual({
      years,
      desalinated: [39.88, 38.58, 38.14, 39.84, 42.8],
      reclaimed: [12.74, 12.08, 13.07, 15.26, 15.03],
    });
  });

  it("deja en blanco lo que no está disponible en Gran Canaria", () => {
    expect(parseSheet(pages["gran-canaria"], "GRAN CANARIA")).toEqual({
      years,
      desalinated: [78.3, 78.3, 78.3, 78.3, 78.3],
      reclaimed: [12.7, 12.7, 12.7, null, null],
    });
  });

  it("no confunde las notas al pie de La Palma con cifras", () => {
    expect(parseSheet(pages["la-palma"], "LA PALMA")).toEqual({
      years,
      desalinated: [null, 0.127, null, 2.17, null],
      reclaimed: [null, null, null, null, null],
    });
  });

  it("rechaza la ficha de otra isla y una tabla con menos filas", () => {
    expect(() => parseSheet(pages.tenerife, "LANZAROTE")).toThrow("no es la de LANZAROTE");
    const cut = structuredClone(pages.tenerife);
    cut[1].texts = cut[1].texts.filter((t) => t.str !== "42,80");
    expect(() => parseSheet(cut, "TENERIFE")).toThrow("4 filas");
  });
});

describe("findProblem", () => {
  it("da por bueno lo publicado, también frente a sí mismo", () => {
    expect(findProblem(published())).toBeNull();
    expect(findProblem(published(), published())).toBeNull();
  });

  const broken = (change) => {
    const data = published();
    change(data);
    return data;
  };

  it("no publica fichas incompletas o inverosímiles", () => {
    expect(findProblem(broken((d) => delete d.islands.tenerife))).toContain("falta tenerife");
    expect(findProblem(broken((d) => (d.islands.lanzarote.desalinated[4] = 2977)))).toContain("inverosímil");
    expect(findProblem(broken((d) => (d.islands.lanzarote.desalinated[4] = -1)))).toContain("inverosímil");
    expect(findProblem(broken((d) => d.islands["el-hierro"].desalinated.fill(null)))).toContain("sin ningún dato");
    expect(findProblem(broken((d) => (d.report = 2024)))).toContain("no cuadran");
    expect(findProblem(broken((d) => (d.updated = null)))).toContain("de cuándo");
  });

  it("no pisa lo publicado con una edición anterior, con menos datos o con saltos grandes", () => {
    const newer = broken((d) => {
      d.report = 2024;
      d.years = [...d.years.slice(1), "2023-24"];
    });
    expect(findProblem(published(), newer)).toContain("anterior");
    expect(findProblem(broken((d) => (d.islands.tenerife.reclaimed[4] = null)), published())).toContain("menos datos");
    expect(findProblem(broken((d) => (d.islands.tenerife.desalinated[4] = 4.28)), published())).toContain("pasa de 42.8 a 4.28");
  });
});

describe("fichero publicado", () => {
  it("es lo que escribe el script", () => {
    expect(serialize(published())).toBe(readFileSync("public/data/agua-canarias.json", "utf8"));
  });

  it("coincide con las fichas de prueba", () => {
    const { islands } = published();
    for (const slug of Object.keys(pages)) {
      const { desalinated, reclaimed } = parseSheet(pages[slug], ISLANDS[slug].name);
      expect(islands[slug]).toMatchObject({ desalinated, reclaimed });
    }
  });

  it("no se mezclan fichas de años distintos", () => {
    const sheet = { years: ["2018-19"], desalinated: [1], reclaimed: [1] };
    expect(() => buildSnapshot({ tenerife: sheet, lanzarote: { ...sheet, years: ["2019-20"] } }, { sheets: {} })).toThrow("mismos años");
  });

  it("la fecha sale de la cabecera del servidor", () => {
    expect(modifiedDay("Thu, 11 Dec 2025 12:28:25 GMT")).toBe("2025-12-11");
    expect(modifiedDay(null)).toBeNull();
  });
});
