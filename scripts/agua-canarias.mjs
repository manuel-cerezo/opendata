// Lógica pura del agua desalada y regenerada de Canarias, y del nivel del agua
// subterránea en Tenerife (sin red), para poder probarla.
//
// El MITECO publica cada año un informe de seguimiento de los planes hidrológicos,
// con una ficha en PDF por demarcación. En Canarias, cada isla es una demarcación.
// El apartado 2.3 de la ficha tiene dos tablas, «Reutilización» y «Desalinización»,
// con cuatro filas cada una (capacidad máxima, volumen autorizado, volumen
// suministrado y volumen suministrado en usos consuntivos) y ocho columnas: el plan
// de 2.º ciclo, el de 3.º, el objetivo y los cinco últimos años hidrológicos.
// De ahí sale el volumen suministrado, en hm³. Los textos llegan de scripts/pdf.mjs.
//
// «-» y «ND» son datos que faltan: van como null, nunca como cero.
//
// El apartado 2.2 da el nivel de unos pocos puntos de control por año (OD-44). Solo se
// lee el de Tenerife: las demás islas tienen demasiados huecos o saltos sin explicar
// (ver «Nivel del agua subterránea en Tenerife» en el README).

export const PAGE_URL =
  "https://www.miteco.gob.es/es/agua/temas/planificacion-hidrologica/planificacion-hidrologica/seguimientoplanes.html";

/** Las siete demarcaciones: la clave es la ruta de su página; `file`, sus siglas en el nombre del PDF. */
export const ISLANDS = {
  "lanzarote": { file: "LAN", name: "LANZAROTE" },
  "fuerteventura": { file: "FUE", name: "FUERTEVENTURA" },
  "gran-canaria": { file: "GCA", name: "GRAN CANARIA" },
  "tenerife": { file: "TEN", name: "TENERIFE" },
  "la-gomera": { file: "GOM", name: "LA GOMERA" },
  "la-palma": { file: "PAL", name: "LA PALMA" },
  "el-hierro": { file: "HIE", name: "EL HIERRO" },
};

const YEARS = 5;
/** Segundo ciclo, tercer ciclo y objetivo, delante de los años. */
const PLAN_COLUMNS = 3;
/** Capacidad máxima, volumen autorizado, volumen suministrado y suministrado en usos consuntivos. */
const ROWS = 4;
const SUPPLIED = 2;
/** Ninguna isla se acerca: Gran Canaria, la que más desala, da 78 hm³. */
const MAX_VOLUME = 200;

/** Las islas cuyo nivel se publica, con los puntos que se esperan en su ficha. `name`: como se escribe en la web. */
export const LEVEL_POINTS = {
  tenerife: {
    1240029: "Rodeo de la Paja",
    1240006: "La Cañada",
    1240035: "Montaña Majúa",
    1240034: "El Portillo",
  },
};
/** Metros. En lo publicado, ningún punto cambia más de 3 m de un año a otro: un salto mayor se mira a mano. */
const MAX_LEVEL_CHANGE = 10;
/** Metros. Lo más que puede cambiar en otra edición un nivel ya publicado. */
const MAX_LEVEL_REVISION = 1;

/** Los PDF de la última edición de la página, y si el Ministerio la llama avance. */
export function findSheets(html) {
  const links = [...html.matchAll(/href="([^"]+\.pdf)"/g)].map(([, href]) => href);
  const sheets = {};
  const reports = new Set();
  for (const [slug, { file }] of Object.entries(ISLANDS)) {
    const found = links.filter((href) => new RegExp(`/\\d{2}-${file}(?:_|-|%20)20\\d{2}\\.pdf$`).test(href));
    if (new Set(found).size !== 1) throw new Error(`Se esperaba una ficha de ${slug} en ${PAGE_URL} y hay ${new Set(found).size}`);
    sheets[slug] = new URL(found[0], PAGE_URL).href;
    reports.add(Number(/(20\d{2})\.pdf$/.exec(found[0])[1]));
  }
  if (reports.size !== 1) throw new Error(`Las fichas son de ediciones distintas: ${[...reports].join(", ")}`);
  const [report] = reports;
  return { report, draft: new RegExp(`Año ${report}\\s*\\(Avance\\)`, "i").test(html), sheets };
}

/** "Thu, 11 Dec 2025 12:28:25 GMT" -> "2025-12-11". */
export function modifiedDay(lastModified) {
  const date = lastModified ? new Date(lastModified) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : null;
}

/** "12,74" -> 12.74; "-" y "ND" -> null; "2,17(3)" -> 2.17. Otra cosa -> undefined: no es una celda. */
export function cellValue(text) {
  const match = /^(-|ND|\d+(?:,\d+)?)\s*(?:\(\d\))?$/.exec(text.trim());
  if (!match) return undefined;
  return match[1] === "-" || match[1] === "ND" ? null : Number(match[1].replace(",", "."));
}

/** "18/19" -> "2018-19". */
const yearLabel = (text) => {
  const match = /(?:^|\s)(\d{2})\/(\d{2})$/.exec(text.trim());
  return match && Number(match[2]) === Number(match[1]) + 1 ? `20${match[1]}-${match[2]}` : null;
};

const isTitle = (text, title) => text.str.replace(/^2\.3\.\d\s*/, "") === title;

/** Textos de la ficha en orden de lectura, con la página. */
const flow = (pages) => pages.flatMap((page, i) => page.texts.map((t) => ({ ...t, page: i })).sort((a, b) => a.y1 - b.y1 || a.x0 - b.x0));

/** El 3 de «hm³», que el PDF guarda como un texto suelto. */
const isExponent = (text, texts) => text.str === "3" && texts.some((t) => /hm$/.test(t.str) && t.page === text.page && Math.abs(t.x1 - text.x0) <= 1);

/** Filas de una tabla: ocho celdas a la misma altura. Puede seguir en la página siguiente, sin repetir la cabecera. */
function readRows(texts) {
  const rows = [];
  for (const text of texts) {
    const value = cellValue(text.str);
    if (value === undefined || isExponent(text, texts)) continue;
    const row = rows.find((r) => r.page === text.page && Math.abs(r.y1 - text.y1) <= 3);
    const cell = { value, x: (text.x0 + text.x1) / 2 };
    if (row) row.cells.push(cell);
    else rows.push({ page: text.page, y1: text.y1, cells: [cell] });
  }
  for (const row of rows) row.cells.sort((a, b) => a.x - b.x);
  return rows.filter((r) => r.cells.length === PLAN_COLUMNS + YEARS);
}

function readTable(texts, name) {
  const header = texts.map((t) => ({ year: yearLabel(t.str), x: (t.x0 + t.x1) / 2 })).filter((t) => t.year).sort((a, b) => a.x - b.x);
  if (header.length !== YEARS) throw new Error(`${name}: se esperaban ${YEARS} años en la cabecera y hay ${header.length}`);
  const rows = readRows(texts);
  if (rows.length !== ROWS) throw new Error(`${name}: se esperaban ${ROWS} filas y se leen ${rows.length}`);
  const supplied = rows[SUPPLIED];
  const cells = supplied.cells.slice(PLAN_COLUMNS);
  // Cada cifra, debajo de su año. Las páginas pares e impares tienen otro margen: se mira que todas se desplacen lo mismo.
  const shifts = cells.map((cell, i) => cell.x - header[i].x);
  if (Math.max(...shifts) - Math.min(...shifts) > 12) throw new Error(`${name}: las cifras no caen debajo de sus años`);
  const label = texts.some((t) => t.page === supplied.page && Math.abs(t.y1 - supplied.y1) <= 14 && /suministrado/i.test(t.str));
  if (!label) throw new Error(`${name}: la tercera fila no es la del volumen suministrado`);
  return { years: header.map((t) => t.year), values: cells.map((c) => c.value) };
}

/** La cabecera de cada página dice «Apéndice 1.20 – TENERIFE», en tres trozos. */
function checkSheet(pages, name) {
  const own = pages.some((p) => p.texts.some((t) => t.str === name && p.texts.some((o) => /^Apéndice/.test(o.str) && Math.abs(o.y1 - t.y1) <= 1)));
  if (!own) throw new Error(`La ficha no es la de ${name}`);
}

/** Una ficha -> { years, desalinated, reclaimed }, en hm³. El índice repite los títulos: se busca el que lleva su número al lado. */
export function parseSheet(pages, name) {
  checkSheet(pages, name);
  const texts = flow(pages);
  const start = texts.findIndex((t, i) => isTitle(t, "Reutilización") && texts.slice(Math.max(0, i - 3), i + 1).some((o) => o.str.startsWith("2.3.1")));
  const middle = texts.findIndex((t, i) => i > start && isTitle(t, "Desalinización") && texts.slice(Math.max(0, i - 3), i + 1).some((o) => o.str.startsWith("2.3.2")));
  const end = texts.findIndex((t, i) => i > middle && /Evolución de los usos y demandas/.test(t.str));
  if (start < 0 || middle < 0 || end < 0) throw new Error(`${name}: no se encuentra el apartado 2.3`);
  const reclaimed = readTable(texts.slice(start, middle), `${name}, reutilización`);
  const desalinated = readTable(texts.slice(middle, end), `${name}, desalinización`);
  if (reclaimed.years.join() !== desalinated.years.join()) throw new Error(`${name}: las dos tablas no son de los mismos años`);
  return { years: desalinated.years, desalinated: desalinated.values, reclaimed: reclaimed.values };
}

/** "1.816,2" y "1744,3" -> 1816.2 y 1744.3; "-" y "ND" -> null. Otra cosa -> undefined. */
export function levelValue(text) {
  const clean = text.trim();
  if (clean === "-" || clean === "ND") return null;
  return /^-?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(clean) ? Number(clean.replaceAll(".", "").replace(",", ".")) : undefined;
}

/**
 * El apartado 2.2 de una ficha -> { years, points: [{ code, name, ground, values }] }, en metros sobre el
 * nivel del mar. `expected`: el nombre de cada punto por su código. Cada fila tiene la época de la medida, la
 * altura del terreno, el nivel de referencia (que no se guarda) y los cinco años; el código va encima, en la
 * primera línea de la celda de la izquierda.
 */
export function parseLevels(pages, name, expected) {
  checkSheet(pages, name);
  const texts = flow(pages);
  const start = texts.findIndex((t, i) => t.str === "Niveles piezométricos" && texts.slice(Math.max(0, i - 3), i).some((o) => o.str === "2.2" && Math.abs(o.y1 - t.y1) <= 1));
  const end = texts.findIndex((t, i) => i > start && t.str === "Notas:");
  if (start < 0 || end < 0) throw new Error(`${name}: no se encuentra el apartado 2.2`);
  const table = texts.slice(start, end);
  if (!table.some((t) => t.str.includes("(msnm)"))) throw new Error(`${name}: los niveles no están en metros sobre el nivel del mar`);

  const header = table.map((t) => ({ year: yearLabel(t.str), x: (t.x0 + t.x1) / 2 })).filter((t) => t.year).sort((a, b) => a.x - b.x);
  if (header.length !== YEARS) throw new Error(`${name}, niveles: se esperaban ${YEARS} años en la cabecera y hay ${header.length}`);
  const codes = table.filter((t) => /^12\d{5}\b/.test(t.str));
  const rows = table.filter((t) => /^(SE|P|I|O|V)$/.test(t.str));
  if (codes.map((t) => t.str.slice(0, 7)).sort().join() !== Object.keys(expected).sort().join()) {
    throw new Error(`${name}: los puntos de control no son los esperados: ${codes.map((t) => t.str.slice(0, 7)).join(", ")}`);
  }
  if (rows.length !== codes.length) throw new Error(`${name}, niveles: hay ${codes.length} puntos y ${rows.length} filas`);

  const points = rows.map((row, i) => {
    const code = codes[i].str.slice(0, 7);
    const place = `${name}, punto ${code}`;
    // El código de cada fila queda por encima de sus cifras, y el de la siguiente, por debajo.
    const next = codes[i + 1];
    const before = (a, b) => a.page < b.page || (a.page === b.page && a.y1 < b.y1);
    if (!before(codes[i], row) || (next && !before(row, next))) throw new Error(`${place}: las cifras no caen al lado del punto`);
    const cells = table
      .filter((t) => t.page === row.page && Math.abs(t.y1 - row.y1) <= 3 && t.x0 > row.x1)
      .map((t) => ({ value: levelValue(t.str), x: (t.x0 + t.x1) / 2 }))
      .sort((a, b) => a.x - b.x);
    if (cells.length !== YEARS + 2 || cells.some((c) => c.value === undefined)) throw new Error(`${place}: se esperaban ${YEARS + 2} cifras`);
    const values = cells.slice(2);
    if (values.some((c, y) => Math.abs(c.x - header[y].x) > 12)) throw new Error(`${place}: las cifras no caen debajo de sus años`);
    return { code, name: expected[code], ground: cells[0].value, values: values.map((c) => c.value) };
  });
  return { years: header.map((t) => t.year), points };
}

/** `parsed`: una ficha leída por isla. `levels`: los niveles de las de `LEVEL_POINTS`. `updated`: el día en que se subió la más reciente. */
export function buildSnapshot(parsed, levels, { report, draft, sheets, updated }) {
  const years = Object.values(parsed)[0].years;
  for (const [slug, sheet] of Object.entries(parsed)) {
    if (sheet.years.join() !== years.join()) throw new Error(`La ficha de ${slug} no es de los mismos años que las demás`);
  }
  for (const [slug, table] of Object.entries(levels)) {
    if (table.years.join() !== years.join()) throw new Error(`Los niveles de ${slug} no son de los mismos años que el resto de la ficha`);
  }
  return {
    source: "Ministerio para la Transición Ecológica y el Reto Demográfico",
    url: PAGE_URL,
    report,
    draft,
    updated,
    unit: "hm³",
    levelUnit: "metros sobre el nivel del mar",
    years,
    islands: Object.fromEntries(
      Object.keys(ISLANDS).map((slug) => [slug, { sheet: sheets[slug], desalinated: parsed[slug].desalinated, reclaimed: parsed[slug].reclaimed }]),
    ),
    levels: Object.fromEntries(Object.entries(levels).map(([slug, { points }]) => [slug, points])),
  };
}

/** Lo mismo que `findProblem`, para los niveles del agua subterránea. */
function findLevelProblem({ years, report, levels }, previous) {
  for (const [slug, expected] of Object.entries(LEVEL_POINTS)) {
    const points = levels?.[slug] ?? [];
    if (points.map((p) => p.code).sort().join() !== Object.keys(expected).sort().join()) return `${slug}: faltan puntos de nivel`;
    for (const { code, ground, values } of points) {
      const place = `${slug}, punto ${code}`;
      if (values.length !== YEARS) return `${place}: faltan años`;
      // Ninguno es surgente: el agua queda siempre por debajo del terreno.
      const bad = values.find((v) => v !== null && !(Number.isFinite(v) && v < ground));
      if (!Number.isFinite(ground) || bad !== undefined) return `${place}: nivel inverosímil: ${bad ?? ground}`;
      const known = values.filter((v) => v !== null);
      const jump = known.findIndex((v, i) => i > 0 && Math.abs(v - known[i - 1]) > MAX_LEVEL_CHANGE);
      if (jump > 0) return `${place}: el nivel salta de ${known[jump - 1]} a ${known[jump]}`;

      const before = previous?.levels?.[slug]?.find((p) => p.code === code);
      if (!before || report < previous.report) continue;
      for (const [i, year] of previous.years.entries()) {
        if (before.values[i] === null || !years.includes(year)) continue;
        const now = values[years.indexOf(year)];
        if (now === null || Math.abs(now - before.values[i]) > MAX_LEVEL_REVISION) return `${place}: el nivel de ${year} pasa de ${before.values[i]} a ${now ?? "sin dato"}`;
      }
    }
  }
  return null;
}

/** Por qué no se debe publicar, o null. */
export function findProblem(snapshot, previous = null) {
  const { years, report, islands } = snapshot;
  if (!snapshot.updated) return "no se sabe de cuándo son las fichas";
  if (years.length !== YEARS) return `hay ${years.length} años`;
  // El informe de 2023 termina en el año hidrológico 2022-23.
  for (const [i, year] of years.entries()) {
    const start = report - YEARS + i;
    if (year !== `${start}-${String(start + 1).slice(2)}`) return `los años no cuadran con el informe de ${report}: ${years.join(", ")}`;
  }
  for (const slug of Object.keys(ISLANDS)) {
    const island = islands[slug];
    if (!island) return `falta ${slug}`;
    for (const key of ["desalinated", "reclaimed"]) {
      if (island[key].length !== YEARS) return `${slug}: faltan años en ${key}`;
      const bad = island[key].find((v) => v !== null && !(Number.isFinite(v) && v >= 0 && v < MAX_VOLUME));
      if (bad !== undefined) return `${slug}: cifra inverosímil en ${key}: ${bad}`;
    }
    if (island.desalinated.every((v) => v === null)) return `${slug}: sin ningún dato de agua desalada`;
  }
  const levelProblem = findLevelProblem(snapshot, previous);
  if (levelProblem) return levelProblem;
  if (!previous) return null;
  if (report < previous.report) return `el informe de ${report} es anterior al publicado, de ${previous.report}`;
  for (const [slug, before] of Object.entries(previous.islands)) {
    for (const key of ["desalinated", "reclaimed"]) {
      const count = (values) => values.filter((v) => v !== null).length;
      if (report === previous.report && count(islands[slug][key]) < count(before[key])) return `${slug}: hay menos datos que antes en ${key}`;
      for (const [i, year] of previous.years.entries()) {
        const now = islands[slug][key][years.indexOf(year)];
        // El Ministerio revisa cifras, pero no de golpe: se mira a mano antes de publicarlo.
        if (now != null && before[key][i] > 1 && Math.abs(now - before[key][i]) > before[key][i] / 2) {
          return `${slug}: ${key} de ${year} pasa de ${before[key][i]} a ${now}`;
        }
      }
    }
  }
  return null;
}

/** Una isla y un punto por línea, para que los cambios se lean bien en git. */
export function serialize(snapshot) {
  const { islands, levels, ...head } = snapshot;
  const rows = Object.entries(islands).map(([slug, island]) => `  ${JSON.stringify(slug)}: ${JSON.stringify(island)}`);
  const points = Object.entries(levels).map(([slug, list]) => `  ${JSON.stringify(slug)}: [\n${list.map((p) => `   ${JSON.stringify(p)}`).join(",\n")}\n  ]`);
  return `${JSON.stringify(head).slice(0, -1)},\n "islands": {\n${rows.join(",\n")}\n },\n "levels": {\n${points.join(",\n")}\n }\n}\n`;
}
