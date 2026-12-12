import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { RESERVES_PAGE, DROUGHT_PAGE, DROUGHT_NEWS, monthOf, discoverOds, readOds, buildReserves, readDrought, latestDrought, findProblem, serialize } from "./baleares.mjs";

const filename = "Reserves_Hidriques_2026_10_com_sempre_editable_es.ods";
const rows = readOds(readFileSync("scripts/fixtures/baleares-2026-10.ods"));
const reserves = buildReserves(rows, filename, RESERVES_PAGE);
const drought = { month: "2026-11", index: 0.403, url: DROUGHT_NEWS };
const snapshot = { reserves, drought };
const now = new Date("2026-12-12T12:00:00Z");
const problem = (s, previous) => findProblem(s, previous, now);

describe("ODS del Govern", () => {
  it("lee la hoja real con celdas combinadas, valores numéricos y repeticiones", () => {
    expect(reserves.month).toBe("2026-10");
    expect(reserves.total).toBe(37);
    expect(reserves.islands.map(({ name, reserves }) => [name, reserves])).toEqual([
      ["Mallorca", 37], ["Menorca", 39], ["Eivissa", 33],
    ]);
    expect(reserves.islands[0].sourceLabel).toBe("MALLORCA Conjunt (mitjana ponderada)");
    expect(problem(snapshot)).toBeNull();
  });

  it("reconoce meses catalanes y castellanos, sin confundir el año", () => {
    expect(["Oct-26", "noviembre de 2026", "Gen-26", "Ab-26", "Agost-26", "Set-26", "Des-25"].map(monthOf))
      .toEqual(["2026-10", "2026-11", "2026-01", "2026-04", "2026-08", "2026-09", "2025-12"]);
    expect(monthOf("13-2026")).toBeNull();
  });

  it("descubre un enlace nuevo y decodifica &amp; sin fijar el identificador", () => {
    expect(discoverOds('<a href="archivopub.do?ctrl=NEW&amp;id=123"><img src="ods.gif"></a>'))
      .toBe("https://www.caib.es/sites/aigua/es/archivopub.do?ctrl=NEW&id=123");
    expect(() => discoverOds("<p>Aún no publicada</p>")).toThrow(/único enlace/);
    expect(() => discoverOds('<a href="https://otro.es/a.ods">ODS</a>')).toThrow(/Govern/);
  });

  it("rechaza HTML, ODS sin contenido y XML mal formado", () => {
    expect(() => readOds(strToU8("<html>no publicado</html>"))).toThrow();
    expect(() => readOds(zipSync({ "otro.xml": strToU8("x") }))).toThrow(/content.xml/);
    expect(() => readOds(zipSync({ "content.xml": strToU8("<mal>") }))).toThrow(/XML/);
  });

  it("no toma septiembre si falta octubre ni confía solo en el nombre del archivo", () => {
    expect(() => buildReserves(rows, filename.replace("2026_10", "2026_11"), RESERVES_PAGE)).toThrow(/última columna/);
    expect(() => buildReserves(rows, "reservas.ods", RESERVES_PAGE)).toThrow(/nombre/);
    const incomplete = structuredClone(rows);
    const mallorca = incomplete.find((row) => row[0]?.text.startsWith("MALLORCA Conjunt"));
    mallorca[14] = { text: "", value: null };
    const result = buildReserves(incomplete, filename, RESERVES_PAGE);
    expect(result.islands[0].reserves).toBeNull();
    expect(problem({ ...snapshot, reserves: result })).toMatch(/faltan reservas/);
  });

  it("no inventa un dato de Pitiüses, pero lo conserva si la hoja lo incluye", () => {
    const expanded = structuredClone(rows);
    const pitiuses = structuredClone(expanded.find((row) => row[0]?.text.startsWith("EIVISSA Conjunt")));
    pitiuses[0].text = "ILLES PITIÜSES Conjunt (mitjana ponderada)";
    expanded.push(pitiuses);
    const result = buildReserves(expanded, filename, RESERVES_PAGE);
    expect(result.islands.at(-1)).toMatchObject({ name: "Illes Pitiüses", reserves: 33 });
    expect(problem({ ...snapshot, reserves: result })).toBeNull();
    expect(problem(snapshot, { ...snapshot, reserves: result })).toMatch(/desaparecido/);
  });

  it("rechaza un total duplicado aunque el primero esté vacío", () => {
    const duplicated = structuredClone(rows);
    const total = duplicated.find((row) => row[0]?.text.startsWith("Balears ("));
    duplicated.push(structuredClone(total));
    total[14] = { text: "", value: null };
    expect(() => buildReserves(duplicated, filename, RESERVES_PAGE)).toThrow(/duplicado/);
  });
});

describe("protección de publicación", () => {
  it("rechaza una isla ausente o duplicada", () => {
    expect(problem({ ...snapshot, reserves: { ...reserves, islands: reserves.islands.slice(0, 2) } })).toMatch(/faltan islas/);
    expect(problem({ ...snapshot, reserves: { ...reserves, islands: [...reserves.islands, reserves.islands[0]] } })).toMatch(/duplicadas/);
  });

  it.each([null, NaN, -1, 101])("rechaza reservas inválidas: %s", (value) => {
    const changed = structuredClone(snapshot);
    changed.reserves.islands[0].reserves = value;
    expect(problem(changed)).toMatch(/faltan reservas|fuera/);
  });

  it("valida el total ponderado sin exigir una media simple", () => {
    expect(problem(snapshot)).toBeNull();
    expect(problem({ ...snapshot, reserves: { ...reserves, total: 80 } })).toMatch(/no cuadra/);
  });

  it("rechaza fechas futuras o que retroceden y un índice incompleto", () => {
    expect(problem({ ...snapshot, reserves: { ...reserves, month: "2027-01" } })).toMatch(/futuro/);
    expect(problem({ ...snapshot, reserves: { ...reserves, month: "2026-09" } }, snapshot)).toMatch(/retroceden/);
    expect(problem({ ...snapshot, drought: null })).toMatch(/falta el índice/);
    expect(problem({ ...snapshot, drought: { ...drought, index: 41 } })).toMatch(/índice/);
    expect(problem({ ...snapshot, drought: { ...drought, month: "2026-09" } }, snapshot)).toMatch(/retrocede/);
    expect(serialize(snapshot)).toBe(serialize(structuredClone(snapshot)));
  });
});

describe("índice de sequía, separado del ODS y de su mes", () => {
  it("lee la página oficial con su fecha propia", () => {
    const html = '<h3>Análisis de la situación en el mes de septiembre 2026</h3><p>La situación general de la demarcación (0,342) es superior a la de hace un año (0,330).</p>';
    expect(readDrought(html, DROUGHT_PAGE)).toEqual({ month: "2026-09", index: 0.342, url: DROUGHT_PAGE });
  });

  it("lee noviembre de la nota oficial fechada, sin tomar el índice previo de octubre", () => {
    const html = '<div class="fecha-detalles">6 desembre 2026 <span>Conselleria</span></div><p>L’índex de sequera hidrològica de les Illes Balears ha pujat de 0,371 a l’octubre a 0,403 al novembre.</p>';
    expect(readDrought(html, DROUGHT_NEWS)).toEqual(drought);
    expect(() => readDrought(html.replace("2026", "2025"), DROUGHT_NEWS)).toThrow(/no reconocida/);
  });

  it("elige el mes más reciente y conserva el anterior si una fuente queda anticuada", () => {
    const september = { ...drought, month: "2026-09", index: 0.342 };
    expect(latestDrought([september, drought])).toEqual(drought);
    expect(latestDrought([september], drought)).toEqual(drought);
    const december = { ...drought, month: "2026-12", index: 0.5 };
    expect(latestDrought([december, drought])).toEqual(december);
    expect(latestDrought([])).toBeNull();
  });
});
