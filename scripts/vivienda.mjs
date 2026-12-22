// Lógica pura del valor tasado de la vivienda libre (OD-65): del CSV del Ministerio de
// Vivienda y Agenda Urbana al JSON que sirve la web.

/** El CSV que el Ministerio enlaza desde su ficha de datos.gob.es, con licencia CC BY 4.0. */
export const CSV_URL = "https://cdn.mivau.gob.es/portal-web-mivau/Datos_MIVAU/CSV/VDP006_01.csv";

export const SOURCE = {
  publisher: "Ministerio de Vivienda y Agenda Urbana",
  title: "Valor tasado de la vivienda",
  url: "https://www.mivau.gob.es/el-ministerio/observatorios-y-estadisticas/estadisticas/valor-tasado-vivienda",
  catalog: "https://datos.gob.es/es/catalogo/e05233601-valor-tasado-de-la-vivienda",
  file: CSV_URL,
  license: "CC BY 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
};

const HEADER = "NIVEL_TERRITORIAL;COD_CCAA;NOM_CCAA;COD_PROV;NOM_PROV;ANIO;TRIMESTRE;VALOR_TASADO_EUR_M2";

/** España lleva el código 00 entre las provincias. */
const SPAIN = "00";
export const PROVINCE_CODES = Array.from({ length: 52 }, (_, i) => String(i + 1).padStart(2, "0"));

/** El primer trimestre de la serie. */
export const SINCE = "1995-Q1";

/** Un valor medio por m² fuera de esto es un error de la fuente (de 1995 a 2026: de 376 a 4.090). */
const MIN_VALUE = 200;
const MAX_VALUE = 12_000;
/** Cambio de un trimestre al siguiente: el mayor ha sido del 16 % en una provincia y del 6 % en España. */
const MAX_PROVINCE_CHANGE = 0.25;
const MAX_SPAIN_CHANGE = 0.1;
/** Provincias sin dato en el último trimestre: han llegado a faltar cinco a la vez, en 2012. */
const MAX_MISSING = 7;
/** De los valores ya publicados, cuántos pueden cambiar. Hasta ahora el Ministerio no ha revisado ninguno. */
const MAX_REVISED = 0.1;

/**
 * El valor de una celda, o null si es un hueco. El CSV escribe los huecos como `0`: son los
 * trimestres que el XLS deja en blanco o marca «n.r» («el dato no es representativo o no
 * existen observaciones»). Un metro cuadrado nunca vale 0 euros.
 */
export function parseValue(text) {
  const clean = text.trim();
  if (clean === "" || /^n\.?\s?r\.?$/i.test(clean)) return null;
  if (!/^\d+([.,]\d+)?$/.test(clean)) throw new Error(`«${clean}» no es un valor`);
  return Number(clean.replace(",", ".")) || null;
}

/** «2026-Q2» → el siguiente, «2026-Q3». */
export function nextQuarter(quarter) {
  const [year, q] = quarter.split("-Q").map(Number);
  return q === 4 ? `${year + 1}-Q1` : `${year}-Q${q + 1}`;
}

/**
 * Las series de España y de cada provincia, trimestre a trimestre. Falla si el fichero no
 * tiene la forma esperada: otras columnas, líneas cortadas, repetidas o que faltan.
 */
export function readCsv(text) {
  const [header, ...lines] = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  if (header.trim() !== HEADER) throw new Error("el CSV ha cambiado de columnas");
  const cells = new Map();
  const found = new Set();
  for (const line of lines) {
    const fields = line.split(";");
    if (fields.length !== 8) throw new Error(`línea cortada: «${line.slice(0, 80)}»`);
    const [level, , , code, , year, quarter, value] = fields;
    // Las comunidades autónomas no se usan.
    if (level !== "PROVINCIA") continue;
    if (!/^(19|20)\d\d$/.test(year) || !/^[1-4]$/.test(quarter)) throw new Error(`trimestre raro: ${year} ${quarter}`);
    const period = `${year}-Q${quarter}`;
    const key = `${code} ${period}`;
    if (cells.has(key)) throw new Error(`se repite la provincia ${code} en ${period}`);
    cells.set(key, parseValue(value));
    found.add(period);
  }
  if (found.size === 0) throw new Error("el CSV no trae datos por provincia");

  const last = [...found].sort().at(-1);
  const quarters = [SINCE];
  while (quarters.at(-1) < last) quarters.push(nextQuarter(quarters.at(-1)));
  const series = (code) =>
    quarters.map((period) => {
      const value = cells.get(`${code} ${period}`);
      if (value === undefined) throw new Error(`falta la línea de la provincia ${code} en ${period}`);
      return value;
    });
  const data = { quarters, spain: series(SPAIN), provinces: Object.fromEntries(PROVINCE_CODES.map((code) => [code, series(code)])) };
  const expected = (PROVINCE_CODES.length + 1) * quarters.length;
  if (cells.size !== expected) throw new Error(`hay ${cells.size} líneas de provincias y se esperaban ${expected}`);
  return data;
}

/** Último día del trimestre: «2026-Q2» → «2026-06-30». */
function quarterEnd(quarter) {
  const [year, q] = quarter.split("-Q").map(Number);
  return new Date(Date.UTC(year, q * 3, 0)).toISOString().slice(0, 10);
}

/** El primer salto entre dos trimestres seguidos con dato por encima del límite. */
function oddChange(values, quarters, limit) {
  const i = values.findIndex((v, i) => i > 0 && v != null && values[i - 1] != null && Math.abs(v / values[i - 1] - 1) > limit);
  return i === -1 ? null : `pasa de ${values[i - 1]} a ${values[i]} €/m² en ${quarters[i]}`;
}

/** Motivo para NO publicar los datos, o null si son razonables. `today` es la fecha de hoy, en ISO. */
export function findProblem(data, published, today) {
  const { quarters, spain, provinces } = data;
  const last = quarters.at(-1);
  if (quarterEnd(last) >= today) return `el trimestre ${last} aún no ha terminado`;
  if (published && last < published.quarters.at(-1)) return `llega hasta ${last} y ya está publicado ${published.quarters.at(-1)}`;

  const all = [["España", spain], ...Object.entries(provinces)];
  for (const [place, values] of all) {
    const odd = values.findIndex((v) => v != null && (v < MIN_VALUE || v > MAX_VALUE));
    if (odd !== -1) return `${place} trae ${values[odd]} €/m² en ${quarters[odd]}`;
    const change = oddChange(values, quarters, place === "España" ? MAX_SPAIN_CHANGE : MAX_PROVINCE_CHANGE);
    if (change) return `${place} ${change}`;
  }

  const gap = spain.indexOf(null);
  if (gap !== -1) return `falta el dato de España en ${quarters[gap]}`;
  const latest = Object.values(provinces).map((values) => values.at(-1));
  const missing = latest.filter((v) => v == null).length;
  if (missing > MAX_MISSING) return `faltan ${missing} provincias en ${last}`;
  // La media de España está siempre entre la provincia más barata y la más cara.
  const known = latest.filter((v) => v != null);
  if (spain.at(-1) < Math.min(...known) || spain.at(-1) > Math.max(...known)) return `la media de España en ${last} no cuadra con las provincias`;

  if (published) {
    const { revised, total } = revisions(data, published);
    if (revised > total * MAX_REVISED) return `cambian ${revised} de los ${total} valores ya publicados`;
  }
  return null;
}

/** Cuántos valores ya publicados son ahora otros. */
export function revisions(data, published) {
  let revised = 0;
  let total = 0;
  const compare = (now, before) =>
    before.forEach((value, i) => {
      total++;
      if (now[i] !== value) revised++;
    });
  compare(data.spain, published.spain);
  for (const [code, before] of Object.entries(published.provinces)) compare(data.provinces[code], before);
  return { revised, total };
}

/** Si traen los mismos valores, aunque el fichero del Ministerio tenga otra fecha. */
export const sameValues = (a, b) =>
  JSON.stringify([a.quarters, a.spain, a.provinces]) === JSON.stringify([b.quarters, b.spain, b.provinces]);

/** El JSON, con una provincia por línea para que los cambios se lean en Git. */
export function serialize({ updated, source, quarters, spain, provinces }) {
  const rows = Object.entries(provinces)
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([code, values]) => `    "${code}": ${JSON.stringify(values)}`);
  return `{
  "updated": ${JSON.stringify(updated)},
  "source": ${JSON.stringify(source)},
  "quarters": ${JSON.stringify(quarters)},
  "spain": ${JSON.stringify(spain)},
  "provinces": {
${rows.join(",\n")}
  }
}
`;
}
