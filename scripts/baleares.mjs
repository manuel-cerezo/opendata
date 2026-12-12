// Lectura y validación de las reservas del Govern. Sin red ni escrituras.
import { unzipSync, strFromU8 } from "fflate";
import { XMLParser, XMLValidator } from "fast-xml-parser";
import { JSDOM } from "jsdom";

export const RESERVES_PAGE = "https://www.caib.es/sites/aigua/es/evolucion_de_las_reservas_hidricas_e_indice_de_sequia-22867/";
export const DROUGHT_PAGE = "https://www.caib.es/sites/aigua/es/index_de_sequera/";
// Mientras el Portal del Agua se pone al día, esta nota oficial ofrece el índice
// de noviembre. Se descarga y se lee; no se transcriben sus cifras al código.
export const DROUGHT_NEWS = "https://www.caib.es/pidip2front/ficha_convocatoria.xhtml?lang=ca&urlSemantica=les-reserves-hidriques-de-les-illes-balears-pugen-fins-al-41-durant-el-mes-de-novembre";
export const SOURCE = "Direcció General de Recursos Hídrics, Govern de les Illes Balears (CC BY-SA)";

const normal = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
const months = [
  ["ene", "enero", "gen", "gener"], ["feb", "febrero", "febrer"], ["mar", "marzo", "marc"],
  ["ab", "abr", "abril"], ["mai", "maig", "may", "mayo"], ["jun", "junio", "juny"],
  ["jul", "julio", "juliol"], ["ag", "ago", "agost", "agosto"], ["set", "sep", "septiembre", "setembre"],
  ["oct", "octubre"], ["nov", "novembre", "noviembre"], ["des", "dic", "diciembre", "desembre"],
];

export function monthOf(text) {
  const m = normal(text).match(/^([a-z]+)[\s.-]+(?:de\s+)?(\d{2}|\d{4})$/);
  if (!m) return null;
  const index = months.findIndex((names) => names.includes(m[1]));
  if (index < 0) return null;
  const year = m[2].length === 2 ? `20${m[2]}` : m[2];
  return `${year}-${String(index + 1).padStart(2, "0")}`;
}

export function discoverOds(html) {
  const doc = new JSDOM(html).window.document;
  const links = [...doc.querySelectorAll("a[href]")].filter((a) =>
    /\.ods(?:$|[?#])/.test(a.getAttribute("href")) || a.querySelector('img[src*="ods.gif"]'),
  );
  if (links.length !== 1) throw new Error("No hay un único enlace ODS de reservas en el Portal del Agua");
  const url = new URL(links[0].getAttribute("href"), "https://www.caib.es/sites/aigua/es/");
  if (url.protocol !== "https:" || url.hostname !== "www.caib.es") throw new Error("El ODS no procede del Govern");
  return url.href;
}

function* elements(nodes, tag) {
  for (const node of nodes ?? []) {
    if (node[tag]) yield node;
    else for (const [key, children] of Object.entries(node)) {
      if (key !== ":@" && Array.isArray(children)) yield* elements(children, tag);
    }
  }
}

function cellText(nodes) {
  return (nodes ?? []).map((node) => Object.entries(node).map(([key, value]) => {
    if (key === "#text") return String(value);
    if (key === "text:s") return " ";
    return Array.isArray(value) ? cellText(value) : "";
  }).join("")).join("").trim();
}

/** Preserve covered cells, blanks and repetitions: otherwise October shifts into September. */
export function readOds(bytes) {
  const zip = unzipSync(bytes, { filter: (file) => file.name === "content.xml" && file.originalSize < 5_000_000 });
  if (!zip["content.xml"]) throw new Error("ODS sin content.xml o demasiado grande");
  const xml = strFromU8(zip["content.xml"]);
  if (XMLValidator.validate(xml) !== true) throw new Error("XML del ODS inválido");
  const tree = new XMLParser({ ignoreAttributes: false, preserveOrder: true, trimValues: false }).parse(xml);
  const rows = [];
  for (const row of elements(tree, "table:table-row")) {
    const cells = [];
    for (const node of row["table:table-row"]) {
      const content = node["table:table-cell"] ?? node["table:covered-table-cell"];
      if (!content) continue;
      const attrs = node[":@"] ?? {};
      const text = cellText(content);
      const raw = attrs["@_office:value"];
      const value = raw === undefined ? null : Number(raw);
      const type = attrs["@_office:value-type"];
      // Only the first 64 columns matter. ODS repeats trailing blanks thousands of times.
      const repeat = Math.min(Number(attrs["@_table:number-columns-repeated"] ?? 1), 64 - cells.length);
      for (let i = 0; i < repeat; i++) cells.push({ text, value, type });
      if (cells.length >= 64) break;
    }
    if (Number(row[":@"]?.["@_table:number-rows-repeated"] ?? 1) > 1 && cells.some((c) => c.text || c.value !== null)) {
      throw new Error("ODS con una fila de datos repetida: requiere revisión");
    }
    rows.push(cells);
    if (rows.length > 2000) throw new Error("ODS con más filas de las esperadas");
  }
  return rows;
}

function percentage(cell) {
  if (!cell || !Number.isFinite(cell.value)) return null;
  const value = cell.type === "percentage" ? cell.value * 100 : cell.value;
  const displayed = Number(cell.text.replace(/[%\s\u00a0]/g, "").replace(",", "."));
  if (!/%/.test(cell.text) || !Number.isFinite(displayed) || Math.abs(value - displayed) > 0.51) return null;
  return Math.round(value * 100) / 100;
}

export function buildReserves(rows, filename, url) {
  const fileMonth = filename.match(/Reserves_Hidriques_(\d{4})_(\d{2})_com_sempre_editable_es\.ods/i);
  if (!fileMonth) throw new Error("El nombre del ODS no identifica su mes");
  const month = `${fileMonth[1]}-${fileMonth[2]}`;
  const headers = rows.filter((row) => row.filter((cell) => monthOf(cell.text)).length >= 12);
  if (headers.length !== 1) throw new Error("Falta la cabecera de los meses o está duplicada");
  const dates = headers[0].map((cell) => monthOf(cell.text));
  const column = dates.lastIndexOf(month);
  if (column < 0 || dates.filter(Boolean).at(-1) !== month) throw new Error("El mes del nombre no coincide con la última columna del ODS");
  const islands = [];
  let total = null;
  let seenTotal = false;
  for (const row of rows) {
    const label = row[0]?.text ?? "";
    if (!/ponderad/i.test(label)) continue;
    const name = normal(label);
    const island = name.startsWith("mallorca") ? "Mallorca" : name.startsWith("menorca") ? "Menorca"
      : name.startsWith("eivissa") ? "Eivissa" : /^(illes )?pitiuses/.test(name) ? "Illes Pitiüses" : null;
    if (island) islands.push({ name: island, sourceLabel: label, reserves: percentage(row[column]) });
    else if (/^(illes )?balears/.test(name)) {
      if (seenTotal) throw new Error("Total de Baleares duplicado");
      seenTotal = true;
      total = percentage(row[column]);
    }
  }
  return { month, total, islands, url, filename };
}

/** The index is not in the ODS: read the dated official page or the press release. */
export function readDrought(html, url) {
  const doc = new JSDOM(html).window.document;
  const text = normal(doc.body.textContent.replace(/\s+/g, " "));
  if (url === DROUGHT_PAGE) {
    const heading = [...doc.querySelectorAll("h3")].map((h) => normal(h.textContent))
      .find((h) => h.includes("analisis de la situacion en el mes de"));
    const month = monthOf(heading?.split("mes de ")[1] ?? "");
    const match = text.match(/situacion general de la demarcacion\s*\((0[,.]\d+)\)/);
    if (!month || !match) throw new Error("No se reconoce el mes o el índice de sequía del portal");
    return { month, index: Number(match[1].replace(",", ".")), url };
  }
  const date = normal(doc.querySelector(".fecha-detalles")?.textContent ?? "").replace(/\s+/g, " ").trim();
  const dateParts = date.match(/^\d+\s+([a-z]+)\s+(\d{4})/);
  const publication = dateParts ? monthOf(`${dateParts[1]} ${dateParts[2]}`) : null;
  const match = text.match(/index de sequera hidrologica de les illes balears ha pujat de 0[,.]\d+ a l.octubre a (0[,.]\d+) al novembre/);
  // This fallback only applies to this particular dated note, never to an unrelated article.
  if (url !== DROUGHT_NEWS || publication !== "2026-12" || !match) throw new Error("Nota oficial de sequía no reconocida");
  return { month: "2026-11", index: Number(match[1].replace(",", ".")), url };
}

export function latestDrought(candidates, previous) {
  const all = [...candidates, ...(previous ? [previous] : [])];
  return all.sort((a, b) => b.month.localeCompare(a.month))[0] ?? null;
}

export function findProblem(snapshot, previous, now = new Date()) {
  const validMonth = (m) => /^20\d{2}-(0[1-9]|1[0-2])$/.test(m) && m <= now.toISOString().slice(0, 7);
  const inRange = (v, max) => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max;
  const r = snapshot.reserves;
  if (!r || !validMonth(r.month)) return "mes de reservas inválido o futuro";
  if (previous && r.month < previous.reserves.month) return "las reservas retroceden de mes";
  const names = r.islands.map((i) => i.name);
  if (!["Mallorca", "Menorca", "Eivissa"].every((n) => names.includes(n)) || new Set(names).size !== names.length || names.length > 4) return "faltan islas o están duplicadas";
  if (previous?.reserves.islands.some((i) => !names.includes(i.name))) return "ha desaparecido una isla del boletín anterior";
  if (!inRange(r.total, 100) || r.islands.some((i) => !inRange(i.reserves, 100))) return "faltan reservas o están fuera de 0–100 %";
  // The official total is weighted, never an arithmetic mean of islands.
  const values = r.islands.map((i) => i.reserves);
  if (r.total < Math.min(...values) - 1 || r.total > Math.max(...values) + 1) return "el total no cuadra con las reservas insulares";
  const d = snapshot.drought;
  if (!d || !validMonth(d.month) || !inRange(d.index, 1)) return "falta el índice de sequía o su mes es inválido";
  if (previous && d.month < previous.drought.month) return "el índice de sequía retrocede de mes";
  return null;
}

export const serialize = (snapshot) => JSON.stringify(snapshot, null, 2) + "\n";
