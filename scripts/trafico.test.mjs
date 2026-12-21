import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import {
  MAX_MISMATCH_DAYS,
  buildRoadDeaths,
  findProblem,
  pairReports,
  pdfLines,
  provinceCode,
  readDaily,
  readMonthSheet,
  readProvinceSheet,
  readProvinces,
  readUntil,
  readXlsx,
  uncachedUrl,
} from "./trafico.mjs";

/** Una página de readPdf con estas filas de texto, una celda cada 40 puntos. */
const page = (rows) => ({
  texts: rows.flatMap((cells, y) =>
    cells.map((str, x) => ({ str: String(str), x0: x * 40, x1: x * 40 + 30, y0: y * 12, y1: y * 12 + 10 })),
  ),
  rects: [],
});

const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

/** El informe resumen, hasta un día de marzo: meses con 8 cifras hasta marzo y con 4 desde abril. */
function dailyPages({ previous = [80, 70, 90, 75, 85, 90, 110, 110, 100, 80, 80, 90], current = [60, 65, 20], day = 10 } = {}) {
  const run = (values) => values.map((_, i) => values.slice(0, i + 1).reduce((a, b) => a + b, 0));
  const crashes = (values) => values.map((v) => v - 5);
  const [pc, cc] = [crashes(previous), crashes(current)];
  const [pa, ca, pca, cca] = [run(previous), run(current), run(pc), run(cc)];
  const deathRows = MONTHS.map((month, i) =>
    i < current.length
      ? [month, pc[i], cc[i], pca[i], cca[i], previous[i], current[i], pa[i], ca[i]]
      : [month, pc[i], pca[i], previous[i], pa[i]],
  );
  const injuredRows = MONTHS.map((month, i) =>
    i < current.length ? [month, previous[i] * 4, current[i] * 4, 0, 0] : [month, previous[i] * 4, 0],
  );
  return [
    page([
      ["Cuadro comparativo de siniestros viales mortales, fallecidos y heridos hospitalizados a 24h en vías interurbanas"],
      [`hasta el ${day} de marzo de 2027.`],
      ["Datos Provisionales"],
    ]),
    page([
      ["Fallecidos por meses. Periodo: del 1 de enero del 2026 al 10 de marzo de 2027."],
      ["Mes", "2026", "2027", "2026", "2027"],
      ...deathRows,
      ["Heridos hospitalizados por meses. Periodo: del 1 de enero del 2026 al 10 de marzo de 2027."],
      ["Mes", "2026", "2027"],
      ...injuredRows,
    ]),
  ];
}

/** El informe por provincias: todas con 1 fallecido el año pasado y en este, salvo Madrid. */
function provincePages({ madrid = 3, day = 10 } = {}) {
  const names = ["Araba/Álava", "Albacete", "Alicante/Alacant", "Almería", "Ávila", "Badajoz", "Balears (Illes)", "Barcelona", "Burgos", "Cáceres", "Cádiz", "Castellón/Castelló", "Ciudad Real", "Córdoba", "Coruña (A)", "Cuenca", "Girona", "Granada", "Guadalajara", "Gipuzkoa", "Huelva", "Huesca", "Jaén", "León", "Lleida", "Rioja (La)", "Lugo", "Madrid", "Málaga", "Murcia", "Navarra", "Ourense", "Asturias", "Palencia", "Palmas (Las)", "Pontevedra", "Salamanca", "Santa Cruz de Tenerife", "Cantabria", "Segovia", "Sevilla", "Soria", "Tarragona", "Teruel", "Toledo", "Valencia/València", "Valladolid", "Bizkaia", "Zamora", "Zaragoza", "Ceuta", "Melilla"];
  const deaths = (name) => (name === "Madrid" ? madrid : 1);
  return [
    page([
      ["Siniestros viales mortales, fallecidos y heridos hospitalizados a 24 h en vías interurbanas por provincias"],
      [`hasta el ${day} de marzo de 2027.`],
      ["Fallecidos por provincias. Periodo: del 1 de enero al 10 de marzo de 2026 y 2027, respectivamente"],
      ["Provincia", "2026", "2027", "2026", "2027"],
      ...names.map((name) => [name, 1, deaths(name), deaths(name) - 1, 1, deaths(name), deaths(name) - 1]),
      ["TOTAL", 52, 54, "4%", 52, 54, "4%"],
    ]),
    page([
      ["Heridos hospitalizados por provincias. Periodo: del 1 de enero al 10 de marzo de 2026 y 2027, respectivamente"],
      ["Provincia", "2026", "2027"],
      // «Santa Cruz de Tenerife», partida en dos trozos, y una diferencia en %.
      ...names.map((name) => (name === "Santa Cruz de Tenerife" ? ["Santa Cruz", "de Tenerife", 2, 2, 0] : [name, 2, 2, "0%"])),
      ["TOTAL", 104, 104, "0%"],
    ]),
  ];
}

describe("pdfLines y readUntil", () => {
  it("junta en una línea los trozos a la misma altura, de izquierda a derecha", () => {
    const [lines] = pdfLines([{ texts: [{ str: "b", x0: 50, y1: 10 }, { str: "a", x0: 0, y1: 11 }, { str: "c", x0: 0, y1: 30 }] }]);
    expect(lines).toEqual([["a", "b"], ["c"]]);
  });

  it("lee el día hasta el que llegan los datos", () => {
    expect(readUntil([["algo"], ["hasta el 6 de enero de 2027."]])).toBe("2027-01-06");
    expect(() => readUntil([["nada"]])).toThrow("hasta qué día");
  });
});

describe("readDaily", () => {
  it("lee los meses de los dos años; los que no han llegado quedan en null", () => {
    const daily = readDaily(dailyPages());
    expect(daily.until).toBe("2027-03-10");
    expect(daily.year).toBe(2027);
    expect(daily.current.deaths).toEqual([60, 65, 20, null, null, null, null, null, null, null, null, null]);
    expect(daily.previous.deaths).toEqual([80, 70, 90, 75, 85, 90, 110, 110, 100, 80, 80, 90]);
    expect(daily.current.fatalCrashes.slice(0, 3)).toEqual([55, 60, 15]);
    expect(daily.previous.hospitalized[11]).toBe(360);
    expect(daily.current.hospitalized.slice(0, 4)).toEqual([240, 260, 80, null]);
  });

  it("falla si los acumulados no cuadran: las columnas no serían las que creemos", () => {
    const pages = dailyPages();
    const febrero = pages[1].texts.filter((t) => t.y1 === pages[1].texts.find((x) => x.str === "Febrero").y1);
    febrero.at(-1).str = "999";
    expect(() => readDaily(pages)).toThrow("acumulados");
  });
});

describe("readProvinces", () => {
  it("lee cada provincia por su código del INE y los totales", () => {
    const { until, provinces, total } = readProvinces(provincePages());
    expect(until).toBe("2027-03-10");
    expect(Object.keys(provinces)).toHaveLength(52);
    expect(provinces["28"]).toEqual({ fatalCrashes: [1, 3], deaths: [1, 3], hospitalized: [2, 2] });
    expect(provinces["38"].hospitalized).toEqual([2, 2]);
    expect(total).toEqual({ fatalCrashes: [52, 54], deaths: [52, 54], hospitalized: [104, 104] });
  });

  it("conoce los nombres de la DGT", () => {
    expect(provinceCode("Coruña (A)")).toBe("15");
    expect(provinceCode("Valencia/València")).toBe("46");
    expect(provinceCode("TOTAL")).toBeNull();
  });
});

/** Un XLSX con estas hojas: filas de celdas (texto o número). */
function xlsx(sheets) {
  const strings = [];
  const ref = (column) => (column >= 26 ? String.fromCharCode(64 + Math.floor(column / 26)) : "") + String.fromCharCode(65 + (column % 26));
  const sheetXml = (rows) =>
    `<worksheet><sheetData>${rows
      .map(
        (cells, r) =>
          `<row r="${r + 1}">${cells
            .map((v, c) =>
              typeof v === "number"
                ? `<c r="${ref(c)}${r + 1}"><v>${v}</v></c>`
                : `<c r="${ref(c)}${r + 1}" t="s"><v>${strings.push(v) - 1}</v></c>`,
            )
            .join("")}</row>`,
      )
      .join("")}</sheetData></worksheet>`;
  const names = Object.keys(sheets);
  const files = Object.fromEntries(names.map((name, i) => [`xl/worksheets/sheet${i + 1}.xml`, strToU8(sheetXml(sheets[name]))]));
  files["xl/workbook.xml"] = strToU8(
    `<workbook><sheets>${names.map((name, i) => `<sheet name="${name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
  );
  files["xl/_rels/workbook.xml.rels"] = strToU8(
    `<Relationships>${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="ws" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
  );
  files["xl/sharedStrings.xml"] = strToU8(`<sst>${strings.map((s) => `<si><t>${s.replace(/&/g, "&amp;")}</t></si>`).join("")}</sst>`);
  return zipSync(files);
}

const monthSheet = [
  ["Tabla 25.1.- Fallecidos según mes del accidente en vías interurbanas"],
  [],
  ["Años", "Ene.", "Feb.", "Mar.", "Abr.", "May.", "Jun.", "Jul.", "Ago.", "Sep.", "Oct.", "Nov.", "Dic.", "TOTAL"],
  [1993, ...Array(12).fill(10), 120],
  [1994, ...Array(12).fill(5), 60],
];

describe("readXlsx", () => {
  it("lee las hojas pedidas, con textos y números en su columna", () => {
    const sheets = readXlsx(xlsx({ Otra: [["x"]], Fallec_24h_I: monthSheet }), ["Fallec_24h_I"]);
    expect(Object.keys(sheets)).toEqual(["Fallec_24h_I"]);
    expect(sheets.Fallec_24h_I[2][13]).toBe("TOTAL");
    expect(sheets.Fallec_24h_I[3][13]).toBe(120);
  });

  it("falla si falta una hoja", () => {
    expect(() => readXlsx(xlsx({ Otra: [["x"]] }), ["Fallec_24h_I"])).toThrow("Fallec_24h_I");
  });
});

describe("readMonthSheet", () => {
  it("da los 12 meses de cada año", () => {
    expect(readMonthSheet(monthSheet)).toEqual({ 1993: Array(12).fill(10), 1994: Array(12).fill(5) });
  });

  it("falla si los meses no suman el total", () => {
    const rows = monthSheet.map((row) => [...row]);
    rows[4][13] = 61;
    expect(() => readMonthSheet(rows)).toThrow("1994");
  });
});

const provinceRows = (madrid = 3) => [
  ["Tabla 8.- Fallecidos en accidentes por provincias en vías interurbanas y urbanas"],
  [],
  ["Provincias", 1993, 1994],
  ...[
    "Araba/Álava", "Albacete", "Alicante/Alacant", "Almería", "Ávila", "Badajoz", "Balears (Illes)", "Barcelona", "Burgos", "Cáceres", "Cádiz", "Castellón/Castelló", "Ciudad Real", "Córdoba", "Coruña (A)", "Cuenca", "Girona", "Granada", "Guadalajara", "Gipuzkoa", "Huelva", "Huesca", "Jaén", "León", "Lleida", "Rioja (La)", "Lugo", "Madrid", "Málaga", "Murcia", "Navarra", "Ourense", "Asturias", "Palencia", "Palmas (Las)", "Pontevedra", "Salamanca", "Santa Cruz de Tenerife", "Cantabria", "Segovia", "Sevilla", "Soria", "Tarragona", "Teruel", "Toledo", "Valencia/València", "Valladolid", "Bizkaia", "Zamora", "Zaragoza", "Ceuta", "Melilla",
  ].map((name) => [name, name === "Madrid" ? madrid : 1, 2]),
  ["TOTAL", 51 + madrid, 104],
];

describe("readProvinceSheet", () => {
  it("da cada provincia por su código y el total de España", () => {
    const { years, provinces, spain } = readProvinceSheet(provinceRows());
    expect(years).toEqual([1993, 1994]);
    expect(provinces["28"]).toEqual([3, 2]);
    expect(spain).toEqual([54, 104]);
  });

  it("falla si las provincias no suman el total", () => {
    const rows = provinceRows();
    rows.at(-1)[1] = 55;
    expect(() => readProvinceSheet(rows)).toThrow("1993");
  });
});

/** El anuario de 1994, con sus meses y sus provincias. */
const yearbook = () => {
  const deaths = readProvinceSheet(provinceRows());
  return { months: readMonthSheet(monthSheet), deaths, crashes: deaths };
};

describe("buildRoadDeaths y findProblem", () => {
  const daily = readDaily(dailyPages());
  const provinces = readProvinces(provincePages());
  // Un anuario de prueba que llega a 1994: los años que no tiene salen del informe diario.
  const build = (overrides = {}) => buildRoadDeaths({ daily, provinces, yearbook: yearbook(), yearbookYear: 1994, ...overrides });

  it("añade del informe diario los años que el anuario aún no tiene, y los marca como provisionales", () => {
    const data = build();
    expect(Object.keys(data.months)).toEqual(["1993", "1994", "2026", "2027"]);
    expect(data.months[2027]).toEqual([60, 65, 20]);
    expect(data.provisional).toEqual([2026, 2027]);
    expect(data.spain.deaths).toEqual({ previous: 52, current: 54 });
    expect(data.provinces["28"].yearbook.deaths).toEqual([3, 2]);
  });

  it("prefiere el anuario al informe diario para un año que ya tiene", () => {
    const book = yearbook();
    book.months[2026] = Array(12).fill(7);
    const data = buildRoadDeaths({ daily, provinces, yearbook: book, yearbookYear: 1994 });
    expect(data.months[2026]).toEqual(Array(12).fill(7));
    expect(data.provisional).toEqual([2027]);
  });

  it("no ve problemas en un informe que cuadra… salvo los meses, que aquí no suman el total", () => {
    // Los meses de 2027 suman 145 y las provincias, 54: no se publica.
    expect(findProblem(build(), null, new Date("2027-03-11"))).toMatch(/meses de 2027 suman 145/);
  });

  it("publica cuando todo cuadra", () => {
    const data = build();
    data.months[2027] = [20, 20, 14];
    expect(findProblem(data, null, new Date("2027-03-11"))).toBeNull();
  });

  it("no publica un informe anterior al ya publicado, ni provincias que no suman", () => {
    const data = build();
    data.months[2027] = [20, 20, 14];
    expect(findProblem(data, { until: "2027-03-11" }, new Date("2027-03-12"))).toMatch(/anterior/);
    data.provinces["28"].deaths.current = 4;
    expect(findProblem(data, null, new Date("2027-03-11"))).toMatch(/provincias suman 55/);
  });

  it("no publica un mes imposible", () => {
    const data = build();
    data.months[2027] = [20, 20, 14];
    data.months[1993][3] = 900;
    expect(findProblem(data, null, new Date("2027-03-11"))).toMatch(/900/);
  });

  it("falla si los dos PDF no son del mismo día", () => {
    expect(() => buildRoadDeaths({ daily: { ...daily, until: "2027-03-09" }, provinces, yearbook: yearbook(), yearbookYear: 1994 })).toThrow(
      "mismo día",
    );
  });
});

describe("pairReports: los dos PDF del informe diario", () => {
  // Como pasó del 19 al 21/12/2026: la CDN servía las provincias de un día antes que el resumen.
  const daily = readDaily(dailyPages({ day: 10 }));
  const provinces = readProvinces(provincePages({ day: 9 }));

  it("publica si los dos son del mismo día", () => {
    expect(pairReports(daily, readProvinces(provincePages()), { until: "2027-03-09" })).toEqual({ publish: true });
    expect(pairReports(daily, readProvinces(provincePages()), null)).toEqual({ publish: true });
  });

  it("si no, no mezcla días: conserva lo publicado y lo avisa con las dos fechas", () => {
    expect(daily.until).toBe("2027-03-10");
    expect(provinces.until).toBe("2027-03-09");
    const pairing = pairReports(daily, provinces, { until: "2027-03-08" });
    expect(pairing.publish).toBe(false);
    expect(pairing.warning).toMatch(/resumen hasta el 2027-03-10, provincias hasta el 2027-03-09/);
    expect(pairing.warning).toMatch(/datos publicados, hasta el 2027-03-08/);
    // También si las provincias van por delante.
    expect(pairReports(provinces, daily, { until: "2027-03-08" }).publish).toBe(false);
  });

  it("buildRoadDeaths sigue negándose a juntarlos", () => {
    expect(() => buildRoadDeaths({ daily, provinces, yearbook: yearbook(), yearbookYear: 1994 })).toThrow("mismo día");
  });

  it("falla si no hay nada publicado que conservar", () => {
    expect(() => pairReports(daily, provinces, null)).toThrow(/no hay datos publicados/);
  });

  it(`falla si lo publicado se queda más de ${MAX_MISMATCH_DAYS} días atrás, para que se vea`, () => {
    expect(pairReports(daily, provinces, { until: "2027-03-03" }).publish).toBe(false);
    expect(() => pairReports(daily, provinces, { until: "2027-03-02" })).toThrow(/8 días atrás/);
  });

  it("pide los PDF sin la copia de la CDN", () => {
    expect(uncachedUrl("https://www.dgt.es/a.pdf", 1797888217606)).toBe("https://www.dgt.es/a.pdf?v=1797888217606");
  });
});
