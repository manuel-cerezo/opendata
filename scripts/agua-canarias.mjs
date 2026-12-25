// Lógica pura del agua desalada y regenerada de Canarias (sin red), para poder probarla.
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

/** Una ficha -> { years, desalinated, reclaimed }, en hm³. El índice repite los títulos: se busca el que lleva su número al lado. */
export function parseSheet(pages, name) {
  // La cabecera de cada página dice «Apéndice 1.20 – TENERIFE», en tres trozos.
  const own = pages.some((p) => p.texts.some((t) => t.str === name && p.texts.some((o) => /^Apéndice/.test(o.str) && Math.abs(o.y1 - t.y1) <= 1)));
  if (!own) throw new Error(`La ficha no es la de ${name}`);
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

/** `parsed`: una ficha leída por isla. `updated`: el día en que se subió la más reciente. */
export function buildSnapshot(parsed, { report, draft, sheets, updated }) {
  const years = Object.values(parsed)[0].years;
  for (const [slug, sheet] of Object.entries(parsed)) {
    if (sheet.years.join() !== years.join()) throw new Error(`La ficha de ${slug} no es de los mismos años que las demás`);
  }
  return {
    source: "Ministerio para la Transición Ecológica y el Reto Demográfico",
    url: PAGE_URL,
    report,
    draft,
    updated,
    unit: "hm³",
    years,
    islands: Object.fromEntries(
      Object.keys(ISLANDS).map((slug) => [slug, { sheet: sheets[slug], desalinated: parsed[slug].desalinated, reclaimed: parsed[slug].reclaimed }]),
    ),
  };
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

/** Una isla por línea, para que los cambios se lean bien en git. */
export function serialize(snapshot) {
  const { islands, ...head } = snapshot;
  const rows = Object.entries(islands).map(([slug, island]) => `  ${JSON.stringify(slug)}: ${JSON.stringify(island)}`);
  return `${JSON.stringify(head).slice(0, -1)},\n "islands": {\n${rows.join(",\n")}\n }\n}\n`;
}
