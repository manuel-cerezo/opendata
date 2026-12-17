import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  DISTRICTS,
  buildScarcity,
  findLinks,
  findProblem,
  hasNewReport,
  modifiedDay,
  monthIndex,
  parseAnnex,
  reportMonth,
  scenarioOfColor,
  serialize,
} from "./escasez.mjs";

/**
 * Páginas reales del anexo 3 del informe de noviembre de 2026 (situación a
 * 31/10/2026), leídas con scripts/pdf.mjs: Miño-Sil, Guadiana (su tabla de UTE
 * empieza debajo de la de UTS y sigue en la página siguiente) y Ceuta.
 */
const pages = JSON.parse(readFileSync("scripts/fixtures/escasez-anexo3-2026-11.json", "utf8"));

const ANNEX =
  "https://www.miteco.gob.es/content/dam/miteco/es/agua/temas/observatorio-nacional-de-la-sequia/2611-Anexo%203-Indicadores%20por%20DH.pdf";

describe("scenarioOfColor", () => {
  it("reconoce los colores de las celdas y de la leyenda", () => {
    expect(scenarioOfColor("#00c853")).toBe("normalidad");
    expect(scenarioOfColor("#00b050")).toBe("normalidad");
    expect(scenarioOfColor("#ffeb3b")).toBe("prealerta");
    expect(scenarioOfColor("#ffb74d")).toBe("alerta");
    expect(scenarioOfColor("#ffc000")).toBe("alerta");
    expect(scenarioOfColor("#f44336")).toBe("emergencia");
    expect(scenarioOfColor("#ff0000")).toBe("emergencia");
  });

  it("no adivina con blancos, grises ni colores dudosos", () => {
    expect(scenarioOfColor("#ffffff")).toBeNull();
    expect(scenarioOfColor("#000000")).toBeNull();
    expect(scenarioOfColor("#808080")).toBeNull();
    expect(scenarioOfColor("#2196f3")).toBeNull();
    expect(scenarioOfColor("#ffd200")).toBeNull();
    expect(scenarioOfColor(undefined)).toBeNull();
  });
});

describe("parseAnnex", () => {
  const parsed = parseAnnex(pages);
  const unit = (code) => parsed.districts.flatMap((d) => d.units).find((u) => u.code === code);

  it("saca la fecha y los doce meses que acaban en ella", () => {
    expect(parsed.date).toBe("2026-10-31");
    expect(parsed.months).toHaveLength(12);
    expect(parsed.months[0]).toBe("2025-11");
    expect(parsed.months.at(-1)).toBe("2026-10");
  });

  it("solo lee las tablas de UTE, no las de sequía prolongada", () => {
    expect(parsed.districts.map((d) => [d.code, d.units.length])).toEqual([
      ["ES010", 6],
      ["ES040", 21],
      ["ES150", 1],
    ]);
  });

  it("toma el escenario del color aunque el índice diga otra cosa", () => {
    // Limia sigue en emergencia con un índice de alerta (0,241), como dice el informe.
    expect(unit("ES010_06")).toMatchObject({ name: "Limia", index: 0.241, scenario: "emergencia" });
    expect(unit("ES010_01")).toMatchObject({ name: "Miño Alto", index: 0.192, scenario: "alerta" });
    expect(unit("ES040_01")).toMatchObject({ name: "Mancha Occidental", index: 0.137, scenario: "emergencia" });
  });

  it("guarda la evolución de cada mes", () => {
    const limia = unit("ES010_06");
    expect(limia.history).toEqual([0.514, 0.533, 0.616, 1, 0.543, 0.377, 0.468, 0.399, 0.415, 0.133, 0.091, 0.241]);
    expect(limia.scenarios.slice(-4)).toEqual(["prealerta", "alerta", "emergencia", "emergencia"]);
    expect(limia.scenarios.every(Boolean)).toBe(true);
  });

  it("junta los nombres de dos renglones", () => {
    expect(unit("ES040_05").name).toBe("Gasset-Torre de Abraham");
    expect(unit("ES040_14").name).toBe("Aljucén-Lácara-Alcazaba");
    expect(unit("ES040_15").name).toBe("Nogales-Jaime Ozores");
  });

  it("sigue la tabla en la página siguiente", () => {
    expect(unit("ES040_21")).toMatchObject({ name: "Chanza-Andévalo", index: 0.622, scenario: "normalidad" });
  });

  it("no acepta un anexo sin fecha", () => {
    const undated = pages.map((p) => ({ ...p, texts: p.texts.filter((t) => !/\d{2}\/\d{2}\/\d{4}/.test(t.str)) }));
    expect(() => parseAnnex(undated)).toThrow(/fecha/);
  });
});

describe("findLinks", () => {
  it("encuentra el informe y su anexo 3 en la página del Observatorio", () => {
    const html = `
      <a href="/content/dam/miteco/es/agua/temas/observatorio-nacional-de-la-sequia/2611-Anexo%202-Situaci%C3%B3n%20embalses.pdf">2</a>
      <a href="/content/dam/miteco/es/agua/temas/observatorio-nacional-de-la-sequia/2611-Anexo%203-Indicadores%20por%20DH.pdf">3</a>
      <a href="/content/dam/miteco/es/agua/temas/observatorio-nacional-de-la-sequia/2611-Informe_SE_nov_2026.pdf">Informe</a>`;
    expect(findLinks(html)).toEqual({
      annex: ANNEX,
      report: "https://www.miteco.gob.es/content/dam/miteco/es/agua/temas/observatorio-nacional-de-la-sequia/2611-Informe_SE_nov_2026.pdf",
    });
    expect(findLinks("<p>nada</p>")).toEqual({ annex: null, report: null });
  });

  it("saca el mes del informe del nombre del fichero", () => {
    expect(reportMonth(ANNEX)).toBe("2026-11");
    expect(reportMonth("https://x/Anexo.pdf")).toBeNull();
  });
});

/** Un informe completo y verosímil: todas las demarcaciones, con diez UTE cada una. */
function complete() {
  const districts = Object.keys(DISTRICTS).map((code) => ({
    code,
    name: DISTRICTS[code],
    units: Array.from({ length: 10 }, (_, i) => ({
      code: `${code}_${String(i + 1).padStart(2, "0")}`,
      name: `UTE ${i + 1}`,
      index: 0.6,
      scenario: "normalidad",
      history: new Array(12).fill(0.6),
      scenarios: new Array(12).fill("normalidad"),
    })),
  }));
  const months = Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, "0")}`);
  return buildScarcity({ date: "2026-12-31", months, districts }, { annex: ANNEX, report: null, updated: "2027-01-05" });
}

describe("buildScarcity", () => {
  it("cuenta las UTE de cada escenario y guarda los escenarios como números", () => {
    const parsed = parseAnnex(pages);
    const snapshot = buildScarcity(parsed, { annex: ANNEX, report: null, updated: "2026-12-01" });
    expect(snapshot.report).toBe("2026-11");
    expect(snapshot.count).toEqual({ normalidad: 16, prealerta: 8, alerta: 2, emergencia: 2 });
    const limia = snapshot.districts[0].units.at(-1);
    expect(limia.scenarios.slice(-3)).toEqual([2, 3, 3]);
    expect(JSON.parse(serialize(snapshot))).toEqual(snapshot);
  });
});

describe("findProblem", () => {
  it("acepta un informe completo", () => {
    expect(findProblem(complete())).toBeNull();
    expect(findProblem(complete(), complete())).toBeNull();
  });

  it("no publica si falta una demarcación o hay pocas UTE", () => {
    const snapshot = complete();
    snapshot.districts = snapshot.districts.filter((d) => d.code !== "ES040");
    expect(findProblem(snapshot)).toMatch(/ES040/);
    const few = complete();
    for (const d of few.districts) d.units = d.units.slice(0, 5);
    expect(findProblem(few)).toMatch(/UTE/);
  });

  it("no publica una UTE sin escenario, sin nombre o con un índice raro", () => {
    const noScenario = complete();
    noScenario.districts[3].units[2].scenario = null;
    expect(findProblem(noScenario)).toMatch(/escenario/);
    const noName = complete();
    noName.districts[0].units[0].name = "";
    expect(findProblem(noName)).toMatch(/nombre/);
    const odd = complete();
    odd.districts[0].units[0].index = 1.4;
    expect(findProblem(odd)).toMatch(/índice/);
  });

  it("no vuelve a un informe más antiguo ni pierde muchas UTE", () => {
    const old = complete();
    old.date = "2026-11-30";
    expect(findProblem(old, complete())).toMatch(/antiguo/);
    const fewer = complete();
    const many = complete();
    for (const d of many.districts) d.units.push(...d.units.map((u) => ({ ...u, code: `${u.code}B` })));
    expect(findProblem(fewer, many)).toMatch(/antes había/);
  });
});

describe("monthIndex", () => {
  it("entiende SEP y SEPT", () => {
    expect(monthIndex("SEP")).toBe(8);
    expect(monthIndex("SEPT")).toBe(8);
    expect(monthIndex("UTE")).toBe(-1);
  });
});

describe("hasNewReport", () => {
  const annex = "https://www.miteco.gob.es/x/2611-Anexo%203-Indicadores%20por%20DH.pdf";
  const previous = { updated: "2026-12-01", source: { annex } };

  it("solo hay informe nuevo si cambia el anexo o su fecha", () => {
    expect(hasNewReport(previous, { annex, updated: "2026-12-01" })).toBe(false);
    expect(hasNewReport(previous, { annex, updated: null })).toBe(false);
    expect(hasNewReport(previous, { annex: annex.replace("2611", "2612"), updated: "2026-12-29" })).toBe(true);
    expect(hasNewReport(previous, { annex, updated: "2026-12-04" })).toBe(true);
    expect(hasNewReport(null, { annex, updated: null })).toBe(true);
  });

  it("lee el día de la cabecera Last-Modified", () => {
    expect(modifiedDay("Tue, 01 Dec 2026 08:16:31 GMT")).toBe("2026-12-01");
    expect(modifiedDay(null)).toBeNull();
    expect(modifiedDay("no es una fecha")).toBeNull();
  });
});
