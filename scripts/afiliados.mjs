// Lógica pura de npm run afiliados: los afiliados medios a la Seguridad Social de cada mes
// en cada provincia y en España, de la tabla PC-Axis de la Seguridad Social (OD-55).

/**
 * La tabla «03m. Por sexo, provincia y regimen» de los afiliados medios, tal como la sirve el
 * PX-Web de la Seguridad Social (w6.seg-social.es). Trae todos los meses desde enero de 2012.
 */
export const PX_URL =
  "https://w6.seg-social.es/PXWeb/Resources/PX/Databases/Afiliados%20en%20alta%20laboral/Afiliados%20Medios/03m.%20Por%20sexo,%20provincia%20y%20regimen.px";

/** Lo que se cita: la estadística de afiliación de la Seguridad Social. */
export const SOURCE = {
  name: "Afiliados medios por sexo, provincia y régimen",
  author: "Ministerio de Inclusión, Seguridad Social y Migraciones",
  url: "https://w6.seg-social.es/PXWeb/pxweb/es/Afiliados%20en%20alta%20laboral/Afiliados%20en%20alta%20laboral__Afiliados%20Medios/03m.%20Por%20sexo,%20provincia%20y%20regimen.px/",
};

/** Las 52 provincias, por su código del INE: la tabla las numera igual («11. Cádiz»). */
export const PROVINCE_CODES = Array.from({ length: 52 }, (_, i) => String(i + 1).padStart(2, "0"));

/** Meses que se guardan, los mismos que del paro registrado: hacen falta 13 para la variación interanual. */
export const KEEP_MONTHS = 25;

/** Por debajo o por encima de esto, el total de España no es verosímil. */
const MIN_SPAIN = 15_000_000;
const MAX_SPAIN = 30_000_000;

/** Lo que puede cambiar el total de España de un mes a otro sin pensar que la tabla viene mal. */
const MAX_MONTHLY_CHANGE = 0.05;

/** Lo que pueden diferir el total nacional de la tabla y la suma de sus provincias. */
const MAX_SUM_GAP = 0.001;

/** Sin acentos ni mayúsculas ni espacios de más: «TODOS LOS REGÍMENES» → «todos los regimenes». */
const normalize = (text) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/**
 * Lee un fichero PC-Axis (ya decodificado de Latin-1): sus palabras clave y sus datos.
 * Devuelve { stub, heading, values: { variable: [valores] }, data: [números o null] }.
 */
export function parsePx(text) {
  const at = text.search(/^DATA=/m);
  if (at < 0) throw new Error("La tabla de la Seguridad Social no trae «DATA=»");
  const head = text.slice(0, at);
  const keys = {};
  // KEY="a","b"; o KEY("variable")="a","b"; — los valores pueden partirse en varias líneas.
  for (const match of head.matchAll(/^([A-Z][A-Z0-9-]*)(?:\("([^"]*)"\))?=((?:"[^"]*"|[^;"])*);/gm)) {
    const [, key, variable, raw] = match;
    const list = [...raw.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
    if (variable !== undefined) (keys[key] ??= {})[variable] = list;
    else keys[key] = list.length ? list : raw.trim();
  }
  const { STUB: stub, HEADING: heading, VALUES: values } = keys;
  if (!Array.isArray(stub) || !Array.isArray(heading) || !values) {
    throw new Error("La tabla de la Seguridad Social no trae STUB, HEADING o VALUES");
  }
  const body = text.slice(at + "DATA=".length);
  const end = body.indexOf(";");
  const data = (end < 0 ? body : body.slice(0, end))
    .split(/\s+/)
    .filter(Boolean)
    .map((cell) => {
      const value = Number(cell.replace(/"/g, ""));
      return Number.isFinite(value) && !/^"?\.+"?$/.test(cell) ? value : null;
    });
  const size = [...stub, ...heading].reduce((n, variable) => n * (values[variable]?.length ?? 0), 1);
  if (data.length !== size) throw new Error(`La tabla de la Seguridad Social trae ${data.length} datos y debería traer ${size}`);
  return { stub, heading, values, data };
}

/** El valor de una celda, dada la posición de cada variable: { Periodo: 3, Provincia: 0, … }. */
export function cell(px, position) {
  let index = 0;
  for (const variable of [...px.stub, ...px.heading]) {
    index = index * px.values[variable].length + position[variable];
  }
  return px.data[index];
}

/** La variable cuyo nombre empieza por alguno de estos, sin acentos: «Regímenes» → «regimen». */
function variableOf(px, ...prefixes) {
  const variable = [...px.stub, ...px.heading].find((v) => prefixes.some((p) => normalize(v).startsWith(p)));
  if (!variable) throw new Error(`La tabla de la Seguridad Social no trae la variable «${prefixes[0]}»`);
  return variable;
}

/** La posición del valor que empieza por `prefix`, sin acentos ni mayúsculas. */
function valueOf(px, variable, prefix) {
  const i = px.values[variable].findIndex((v) => normalize(v).startsWith(prefix));
  if (i < 0) throw new Error(`La tabla de la Seguridad Social no trae «${prefix}» en «${variable}»`);
  return i;
}

/** «202611» → «2026-11». */
function monthOf(code) {
  const match = /^(\d{4})(\d{2})$/.exec(code.trim());
  return match && Number(match[2]) >= 1 && Number(match[2]) <= 12 ? `${match[1]}-${match[2]}` : null;
}

/** «11. Cádiz» → «11»; «Total Nacional» → «total»; lo demás, null. */
export function placeOf(name) {
  if (normalize(name).startsWith("total")) return "total";
  const match = /^(\d{1,2})\.\s/.exec(name.trim());
  const code = match?.[1].padStart(2, "0");
  return code && PROVINCE_CODES.includes(code) ? code : null;
}

/**
 * Los afiliados de todos los regímenes y de los dos sexos, por mes y lugar, redondeados:
 * { "2026-11": { total: 22_100_000, "11": 430_000, … }, … }.
 */
export function readAffiliates(px) {
  const period = variableOf(px, "periodo");
  const province = variableOf(px, "provincia");
  const regime = variableOf(px, "regimen");
  const sex = variableOf(px, "sexo");
  const fixed = { [regime]: valueOf(px, regime, "todos"), [sex]: valueOf(px, sex, "total") };
  const places = px.values[province].map(placeOf);

  const months = {};
  px.values[period].forEach((code, p) => {
    const month = monthOf(code);
    if (!month) return;
    places.forEach((place, i) => {
      const value = place && cell(px, { ...fixed, [period]: p, [province]: i });
      if (place && Number.isFinite(value) && value > 0) (months[month] ??= {})[place] = Math.round(value);
    });
  });
  return months;
}

/**
 * Los KEEP_MONTHS últimos meses con todas las provincias, en series: una por provincia y otra
 * para España, que es el total nacional de la propia tabla (como lo publica el Ministerio).
 */
export function buildSeries(months, updated) {
  const complete = Object.keys(months)
    .filter((month) => Number.isFinite(months[month].total) && PROVINCE_CODES.every((code) => Number.isFinite(months[month][code])))
    .sort()
    .slice(-KEEP_MONTHS);
  return {
    source: SOURCE,
    updated,
    months: complete,
    spain: complete.map((month) => months[month].total),
    provinces: Object.fromEntries(PROVINCE_CODES.map((code) => [code, complete.map((month) => months[month][code])])),
  };
}

/** Por qué no se debe publicar esta versión, o null si todo cuadra. */
export function findProblem(series, previous) {
  const { months, spain, provinces } = series;
  if (months.length < 13) return `solo trae ${months.length} meses completos, y hacen falta 13 para la variación interanual`;
  const last = months.at(-1);
  const total = spain.at(-1);
  if (total < MIN_SPAIN || total > MAX_SPAIN) return `el total de España de ${last} (${total}) no es verosímil`;
  const before = spain.at(-2);
  if (Math.abs(total / before - 1) > MAX_MONTHLY_CHANGE) return `el total de España cambia demasiado de un mes a otro (${before} → ${total})`;
  const sum = PROVINCE_CODES.reduce((n, code) => n + provinces[code].at(-1), 0);
  if (Math.abs(sum / total - 1) > MAX_SUM_GAP) return `las provincias suman ${sum} en ${last} y el total de España es ${total}`;
  const lastBefore = previous?.months?.at(-1);
  if (lastBefore && last < lastBefore) return `trae hasta ${last}, y ya se había publicado ${lastBefore}`;
  return null;
}

/** JSON con una provincia por línea: los diffs de cada mes se leen bien. */
export function serialize(series) {
  const head = JSON.stringify({ source: series.source, updated: series.updated, months: series.months, spain: series.spain });
  const rows = PROVINCE_CODES.map((code) => `  ${JSON.stringify(code)}: ${JSON.stringify(series.provinces[code])}`);
  return `${head.slice(0, -1)},\n "provinces": {\n${rows.join(",\n")}\n }\n}\n`;
}
