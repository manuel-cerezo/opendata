// Galerías, pozos y manantiales de Tenerife, del inventario del Consejo Insular de
// Aguas en datos.tenerife.es. Lectura y validación, sin red ni escrituras.

export const PACKAGE_ID = "obras-de-captacion-de-aguas-subterraneas-de-la-isla-de-tenerife";
export const PACKAGE_API = `https://datos.tenerife.es/ckan/api/3/action/package_show?id=${PACKAGE_ID}`;
export const DATASET_URL = `https://datos.tenerife.es/ckan/dataset/${PACKAGE_ID}`;
export const SOURCE = "Consejo Insular de Aguas de Tenerife, datos.tenerife.es (CC BY)";

/** Each kind of work, as named in the catalogue and in its CSV. */
export const KINDS = {
  galerias: { name: "galerias de tenerife", place: "bocamina", flow: "caudal_aprovechado_" },
  pozos: { name: "pozos de tenerife", place: "brocal", flow: "caudal_explotacion_medio_" },
  manantiales: { name: "manantiales de tenerife", place: "obra", flow: null },
};

/** Years every series must keep. The wells have no 2005; the galleries do. */
export const REQUIRED_YEARS = [1985, 1991, 1995, 2000, 2010, 2015, 2020, 2022];
/** Fewer rows than this means a truncated or different file. */
export const MIN_ROWS = { galerias: 1000, pozos: 360, manantiales: 280 };
/** Plausible island totals, in litres per second, for any year. */
export const TOTAL_RANGE = { galerias: [1000, 9000], pozos: [500, 4000] };
/** The largest gallery gives some 340 l/s: one far above is a typo or a unit change. */
export const MAX_WORK_FLOW = 1000;
/** A box around Tenerife, with some sea. */
export const BOUNDS = { south: 27.95, north: 28.65, west: -16.95, east: -16.05 };

const normal = (s) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function checkUrl(url) {
  const parsed = new URL(url);
  if (parsed.protocol !== "https:" || parsed.hostname !== "datos.tenerife.es") throw new Error(`Recurso fuera de datos.tenerife.es: ${url}`);
  return parsed.href;
}

/** The CSV and the data dictionary of each kind, found by name in the package. */
export function pickResources(pkg) {
  if (!pkg?.success || !pkg.result) throw new Error("Respuesta de CKAN sin resultado");
  const { result } = pkg;
  if (result.license_id !== "cc-by") throw new Error(`La licencia ha cambiado: ${result.license_id}`);
  const resources = {};
  for (const [kind, { name }] of Object.entries(KINDS)) {
    const find = (format, label) => {
      const found = result.resources.filter((r) => normal(r.format ?? "") === format && normal(r.name ?? "") === label);
      if (found.length !== 1) throw new Error(`No hay un único ${format.toUpperCase()} «${label}» en el catálogo`);
      return checkUrl(found[0].url);
    };
    resources[kind] = { csv: find("csv", name), dictionary: find("json", `diccionario de datos de ${name}`) };
  }
  return resources;
}

/** "Fecha actualización: Agosto 2025" in the description, as 2025-08. */
export function updatedMonth(pkg) {
  const match = normal(pkg.result.notes ?? "").match(/fecha (?:de )?actualizacion:? ([a-z]+) (?:de )?(\d{4})/);
  const month = match ? MONTHS.indexOf(match[1]) : -1;
  if (month < 0) throw new Error("La descripción no dice cuándo se actualizó el inventario");
  return `${match[2]}-${String(month + 1).padStart(2, "0")}`;
}

/** RFC 4180, with the quotes the source puts around decimal commas. */
export function parseCsv(text) {
  text = text.replace(/^﻿/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (quoted) throw new Error("CSV con comillas sin cerrar");
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.length > 1 || r[0] !== "");
}

/** "4,6" and "3.3" alike; empty is no data. Thousands separators or text are refused. */
export function flowValue(text) {
  const value = text.trim();
  if (value === "") return null;
  if (!/^\d+(?:[.,]\d+)?$/.test(value)) throw new Error(`Caudal no numérico: «${text}»`);
  return Number(value.replace(",", "."));
}

/** The columns whose description in the dictionary says litres per second. */
export function litresPerSecond(dictionary) {
  const columns = dictionary?.tableSchema?.columns;
  if (!Array.isArray(columns)) throw new Error("Diccionario de datos sin columnas");
  return new Set(columns.filter((c) => /litros\s*\/\s*segundo/i.test(c["dc:description"] ?? "")).map((c) => c.name.trim()));
}

const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;

/** One kind of work: its years and its rows, with coordinates and flows. */
export function readKind(kind, text, dictionary) {
  const { place, flow } = KINDS[kind];
  const [header, ...data] = parseCsv(text);
  // Some headers come with a space in front: " caudal_aprovechado_2005".
  const names = header.map((h) => h.trim());
  const column = (name) => {
    const index = names.indexOf(name);
    if (index < 0 || names.lastIndexOf(name) !== index) throw new Error(`${kind}: falta la columna ${name} o está repetida`);
    return index;
  };
  const code = column("obra_codigo");
  const lat = column(`${place}_latitud`);
  const lon = column(`${place}_longitud`);
  const years = [];
  if (flow) {
    const units = litresPerSecond(dictionary);
    for (const name of names) {
      const year = name.startsWith(flow) ? Number(name.slice(flow.length)) : NaN;
      if (!Number.isInteger(year)) continue;
      if (!units.has(name)) throw new Error(`${kind}: el diccionario no da ${name} en litros por segundo`);
      years.push(year);
    }
    if (years.join() !== [...years].sort((a, b) => a - b).join()) throw new Error(`${kind}: años desordenados`);
  }
  const yearColumns = years.map((year) => column(`${flow}${year}`));
  const rows = data.map((cells, i) => {
    if (cells.length !== names.length) throw new Error(`${kind}: la fila ${i + 2} tiene ${cells.length} celdas, no ${names.length}`);
    return {
      code: cells[code].trim(),
      lat: Number(cells[lat]),
      lon: Number(cells[lon]),
      flows: yearColumns.map((index) => flowValue(cells[index])),
    };
  });
  return { years, rows };
}

/** Totals by year and the points of the map, compact: [lon, lat, flow of the last year]. */
export function buildSnapshot(kinds, { updated, resources }) {
  const totals = {};
  for (const kind of ["galerias", "pozos"]) {
    const { years, rows } = kinds[kind];
    totals[kind] = years.map((year, j) => {
      const values = rows.map((r) => r.flows[j]).filter((v) => v !== null);
      return {
        year,
        flow: round(values.reduce((sum, v) => sum + v, 0), 1),
        working: values.filter((v) => v > 0).length,
      };
    });
  }
  const point = (r) => [round(r.lon, 4), round(r.lat, 4)];
  return {
    source: SOURCE,
    publisher: "Consejo Insular de Aguas de Tenerife (CIATF)",
    license: "CC BY",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/deed.es",
    url: DATASET_URL,
    resources,
    updated,
    unit: "l/s",
    counts: Object.fromEntries(Object.entries(kinds).map(([kind, { rows }]) => [kind, rows.length])),
    totals,
    points: {
      galerias: kinds.galerias.rows.map((r) => [...point(r), r.flows.at(-1)]),
      pozos: kinds.pozos.rows.map((r) => [...point(r), r.flows.at(-1)]),
      manantiales: kinds.manantiales.rows.map(point),
    },
  };
}

/** Why the snapshot must not be published, or null. Checks the rows before they are summed. */
export function findProblem(kinds, snapshot, previous) {
  for (const [kind, { years, rows }] of Object.entries(kinds)) {
    if (rows.length < MIN_ROWS[kind]) return `${kind}: solo ${rows.length} filas`;
    if (previous && rows.length < previous.counts[kind] * 0.95) return `${kind}: faltan filas respecto a la versión anterior`;
    const codes = new Set(rows.map((r) => r.code));
    if (codes.size !== rows.length || codes.has("")) return `${kind}: códigos de obra vacíos o repetidos`;
    const outside = rows.find((r) => !(r.lat >= BOUNDS.south && r.lat <= BOUNDS.north && r.lon >= BOUNDS.west && r.lon <= BOUNDS.east));
    if (outside) return `${kind}: la obra ${outside.code} queda fuera de Tenerife`;
    if (kind === "manantiales") continue;
    const missing = REQUIRED_YEARS.filter((y) => !years.includes(y));
    if (missing.length) return `${kind}: faltan los años ${missing.join(", ")}`;
    const lost = previous?.totals[kind].map((t) => t.year).filter((y) => !years.includes(y)) ?? [];
    if (lost.length) return `${kind}: desaparecen los años ${lost.join(", ")}`;
    const big = rows.find((r) => r.flows.some((v) => v > MAX_WORK_FLOW));
    if (big) return `${kind}: la obra ${big.code} tiene un caudal inverosímil`;
  }
  for (const kind of ["galerias", "pozos"]) {
    const [min, max] = TOTAL_RANGE[kind];
    for (const { year, flow, working } of snapshot.totals[kind]) {
      if (!(flow >= min && flow <= max)) return `${kind}: total de ${year} fuera de ${min}–${max} l/s`;
      if (working < 50) return `${kind}: solo ${working} obras con caudal en ${year}`;
      // A published year should not be rewritten by much.
      const before = previous?.totals[kind].find((t) => t.year === year);
      if (before && Math.abs(flow - before.flow) > before.flow * 0.2) return `${kind}: el total de ${year} cambia más de un 20 %`;
    }
  }
  return null;
}

export const serialize = (snapshot) => JSON.stringify(snapshot) + "\n";
