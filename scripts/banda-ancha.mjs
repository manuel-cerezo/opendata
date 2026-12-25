// Lógica pura de las líneas de banda ancha fija (OD-66): de los dos ficheros de la CNMC (España, mes a
// mes, y provincias, año a año) al JSON que sirve la web.
import { BROADBAND_START, TECHNOLOGIES, addMonths } from "../src/constants/broadband.ts";
import { PROVINCES } from "../src/constants/provinces.ts";

export const LICENSE_ID = "CC-BY-SA-4.0";

/**
 * De quién son los datos y con qué licencia. La CC BY-SA obliga a citar, a decir qué se ha cambiado y a
 * compartir lo derivado con la misma licencia: por eso el fichero lo lleva dentro.
 */
export const SOURCE = {
  publisher: "Comisión Nacional de los Mercados y la Competencia (CNMC)",
  title: "Telecomunicaciones Mensual y Telecomunicaciones Geográfico (CNMC|Data)",
  url: "https://catalogodatos.cnmc.es/dataset/ds_24561_1",
  provincesUrl: "https://catalogodatos.cnmc.es/dataset/ds_24375_1",
  license: "CC BY-SA 4.0",
  licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/deed.es",
  terms: "https://data.cnmc.es/recursos/licencias-y-reutilizacion",
  changes:
    "Líneas sumadas de todos los operadores y agrupadas en cuatro tecnologías; líneas por cada 100 habitantes calculadas con la población que se deduce de las tasas de la CNMC. Este fichero derivado se comparte con la misma licencia, CC BY-SA 4.0. La CNMC no participa en él ni lo respalda.",
};

/** Más peso que este no se publica: hoy son unos 15 KB y crece menos de 1 KB al año. */
export const MAX_BYTES = 30_000;

/** Los nombres de la CNMC que no coinciden con los nuestros. */
const CNMC_NAMES = {
  "Araba/Álava": "01",
  "Alicante/Alacant": "03",
  "Balears, Illes": "07",
  "Castellón/Castelló": "12",
  "Coruña, A": "15",
  "Rioja, La": "26",
  "Palmas, Las": "35",
  "Valencia/València": "46",
};
const CODES = new Map([...PROVINCES.map(({ name, code }) => [name, code]), ...Object.entries(CNMC_NAMES)]);

/** El enlace al CSV de un conjunto del catálogo (cambia en cada publicación) y su fecha. */
export function findCsv(response) {
  const dataset = response?.result;
  if (!response?.success || !dataset) throw new Error("el catálogo no devuelve el conjunto");
  if (dataset.license_id !== LICENSE_ID) throw new Error(`«${dataset.title}» ya no tiene licencia ${LICENSE_ID}, sino ${dataset.license_id}`);
  const files = dataset.resources.filter((r) => r.format === "CSV" && r.url_type === "upload");
  if (files.length !== 1) throw new Error(`«${dataset.title}» trae ${files.length} ficheros CSV y se esperaba uno`);
  const updated = dataset.extras.find((e) => e.key === "modified")?.value;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(updated)) throw new Error(`«${dataset.title}» trae una fecha rara: «${updated}»`);
  return { url: files[0].url, updated };
}

/** Las filas de un CSV de la CNMC (punto y coma, sin comillas), como objetos. */
export function parseRows(text) {
  if (text.includes('"')) throw new Error("el CSV trae comillas, y hasta ahora no las usaba");
  const [header, ...lines] = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((line) => line.split(";"));
  return lines.map((cells) => {
    if (cells.length !== header.length) throw new Error(`una fila trae ${cells.length} columnas y no ${header.length}: ${cells.join(";")}`);
    return Object.fromEntries(header.map((name, i) => [name, cells[i]]));
  });
}

/** «19840» → 19840. Un hueco no es un cero: si falta la cifra, no se publica. */
export function parseLines(text) {
  if (!/^\d+$/.test(text)) throw new Error(`número de líneas raro: «${text}»`);
  return Number(text);
}

/** «13,5» → 13.5. */
export function parseRate(text) {
  if (!/^\d+(,\d+)?$/.test(text)) throw new Error(`tasa de penetración rara: «${text}»`);
  return Number(text.replace(",", "."));
}

const MONTHLY = { period: "Mes", place: "País", service: "Banda ancha fija minorista", technology: "Tecnología de Acceso", lines: "Líneas (Núm)", names: "monthly" };
const YEARLY = { period: "Año", place: "Provincia", service: "Banda ancha fija", technology: "Tecnología de Acceso BAF", lines: "Lineas o Accesos (Núm)", names: "yearly" };

/**
 * Las líneas de banda ancha fija de un fichero: { periodo: { lugar: [{ technology, lines, rate }] } }.
 * Cada fila es un operador con una tecnología, y no hay totales: se suman todas. Falla si se repite una
 * fila o si aparece un total, que contarían las líneas dos veces.
 */
function readFile(rows, columns) {
  const technologies = new Map(TECHNOLOGIES.flatMap((t) => t[columns.names].map((name) => [name, t.key])));
  const seen = new Set();
  const periods = {};
  for (const row of rows) {
    if (row["Servicio"] !== columns.service) continue;
    const period = row[columns.period];
    const place = row[columns.place];
    const operator = row["Operador"];
    const name = row[columns.technology];
    const technology = technologies.get(name);
    const key = [period, place, operator, name].join(" · ");
    if (row["Concepto"] !== "Líneas" || row["Unidades"] !== "Unidades") throw new Error(`fila que no son líneas: ${key}`);
    if (!technology) throw new Error(`tecnología desconocida: «${name}»`);
    if (!operator || operator === "N/A" || /total/i.test(operator)) throw new Error(`fila sin operador: ${key}`);
    if (seen.has(key)) throw new Error(`fila repetida: ${key}`);
    seen.add(key);
    ((periods[period] ??= {})[place] ??= []).push({
      technology,
      lines: parseLines(row[columns.lines]),
      rate: parseRate(row["Tasa de Penetración (%)"]),
    });
  }
  if (!seen.size) throw new Error(`no hay ninguna línea de «${columns.service}»`);
  return periods;
}

const sum = (values) => values.reduce((a, b) => a + b, 0);

/** Las líneas de cada tecnología; null si la fuente no da ninguna fila de ella. */
function byTechnology(rows) {
  return Object.fromEntries(
    TECHNOLOGIES.map(({ key }) => {
      const own = rows.filter((r) => r.technology === key);
      return [key, own.length ? sum(own.map((r) => r.lines)) : null];
    }),
  );
}

/**
 * Los habitantes con los que la CNMC ha calculado las tasas. Cada una viene redondeada a una décima, así que
 * acota la población entre dos valores, y todas juntas la acotan mucho. Sumar las tasas ya redondeadas
 * se desvía hasta tres décimas. Si no hay ninguna población que cuadre con todas, la tasa ha dejado de ser
 * «líneas por cada 100 habitantes».
 */
export function impliedPopulation(rows, where) {
  const low = Math.max(...rows.map((r) => (r.lines / (r.rate + 0.0501)) * 100));
  const high = Math.min(...rows.map((r) => (r.rate > 0.05 ? (r.lines / (r.rate - 0.0501)) * 100 : Infinity)));
  if (!(low > 0 && low <= high && high < low * 1.05)) throw new Error(`las tasas de penetración de ${where} no cuadran con una misma población`);
  return (low + high) / 2;
}

/** Con dos decimales, para que la web los redondee una sola vez. */
const twoDecimals = (value) => Math.round(value * 100) / 100;

/** El JSON de la web, con los dos ficheros por separado: cada uno tiene su fecha y su criterio. */
export function buildBroadband(monthlyRows, yearlyRows, updated) {
  const monthly = readFile(monthlyRows, MONTHLY);
  const last = Object.keys(monthly).sort().at(-1);
  const months = [];
  for (let month = BROADBAND_START; month <= last; month = addMonths(month, 1)) months.push(month);
  const spain = months.map((month) => {
    const rows = monthly[month]?.["España"];
    if (!rows) throw new Error(`falta el mes ${month}`);
    return byTechnology(rows);
  });
  const lastRows = monthly[last]["España"];

  const yearly = readFile(yearlyRows, YEARLY);
  const year = Object.keys(yearly).sort().at(-1);
  let population = 0;
  const provinces = {};
  for (const [name, rows] of Object.entries(yearly[year])) {
    const code = CODES.get(name);
    if (!code) throw new Error(`provincia desconocida: «${name}»`);
    const people = impliedPopulation(rows, `${name} en ${year}`);
    population += people;
    provinces[code] = { ...byTechnology(rows), rate: twoDecimals((sum(rows.map((r) => r.lines)) / people) * 100) };
  }
  const yearLines = sum(Object.values(yearly[year]).flat().map((r) => r.lines));

  return {
    source: SOURCE,
    updated,
    months,
    spain: Object.fromEntries(TECHNOLOGIES.map(({ key }) => [key, spain.map((m) => m[key])])),
    rate: twoDecimals((sum(lastRows.map((r) => r.lines)) / impliedPopulation(lastRows, last)) * 100),
    year: Number(year),
    yearRate: twoDecimals((yearLines / population) * 100),
    provinces: Object.fromEntries(Object.entries(provinces).sort(([a], [b]) => (a < b ? -1 : 1))),
  };
}

/** Las líneas de todas las tecnologías que da la fuente en un mes o en una provincia. */
const totalOf = (values) => sum(TECHNOLOGIES.map(({ key }) => values[key] ?? 0));
const monthOf = (data, i) => Object.fromEntries(TECHNOLOGIES.map(({ key }) => [key, data.spain[key][i]]));

/** Motivo para NO publicar los datos, o null si son completos y razonables. */
export function findProblem(data, published, today = new Date().toISOString().slice(0, 10)) {
  const { months, year, provinces } = data;
  const last = months.at(-1);
  if (months[0] !== BROADBAND_START) return `la serie empieza en ${months[0]} y no en ${BROADBAND_START}`;
  if (last >= today.slice(0, 7)) return `el mes ${last} aún no ha terminado`;

  const totals = months.map((_, i) => totalOf(monthOf(data, i)));
  for (let i = 1; i < months.length; i++) {
    // El mayor salto de un mes a otro ha sido del 3,3 %, en enero de 2024. Que falte un operador grande es más.
    const change = totals[i] / totals[i - 1] - 1;
    if (!(Math.abs(change) <= 0.05)) return `el total pasa de ${totals[i - 1]} a ${totals[i]} líneas en ${months[i]}`;
    for (const { key, name } of TECHNOLOGIES) {
      const [before, after] = [data.spain[key][i - 1], data.spain[key][i]];
      // El ADSL dejó de venir en julio de 2025, cuando le quedaban 4.108 líneas.
      if (after == null && before > 50_000) return `en ${months[i]} no hay líneas de ${name}, y el mes anterior había ${before}`;
    }
  }
  const fibre = data.spain.fibre.at(-1) / totals.at(-1);
  if (!(fibre >= 0.8)) return `la fibra es el ${Math.round(fibre * 100)} % de las líneas en ${last}`;
  if (!(data.rate >= 30 && data.rate <= 60)) return `hay ${data.rate} líneas por cada 100 habitantes en ${last}`;

  const missing = PROVINCES.filter(({ code }) => !provinces[code]);
  if (missing.length) return `faltan provincias en ${year}: ${missing.map((p) => p.name).join(", ")}`;
  for (const { code, name } of PROVINCES) {
    const share = provinces[code].fibre / totalOf(provinces[code]);
    // En 2025, de 81 % a 99 %, y de 29 a 46 líneas por cada 100 habitantes.
    if (provinces[code].fibre == null || !(share >= 0.6 && share <= 1)) return `la fibra de ${name} en ${year} no es verosímil`;
    if (!(provinces[code].rate >= 20 && provinces[code].rate <= 70)) return `${name} tiene ${provinces[code].rate} líneas por cada 100 habitantes en ${year}`;
  }
  // El fichero anual recoge más operadores que el mensual: desde 2007, entre un 0,4 % menos y un 2,9 % más.
  const december = totals[months.indexOf(`${year}-12`)];
  if (december == null) return `no hay datos mensuales de diciembre de ${year} con los que comparar las provincias`;
  const yearTotal = sum(Object.values(provinces).map(totalOf));
  if (!(Math.abs(yearTotal / december - 1) <= 0.05)) return `las provincias suman ${yearTotal} líneas en ${year} y España tenía ${december} en diciembre`;

  if (published) {
    if (last < published.months.at(-1)) return `llega hasta ${last} y lo publicado, hasta ${published.months.at(-1)}`;
    if (year < published.year) return `las provincias son de ${year} y lo publicado, de ${published.year}`;
    for (const [i, month] of published.months.entries()) {
      const before = monthOf(published, i);
      const after = monthOf(data, i);
      const gone = TECHNOLOGIES.find(({ key }) => before[key] != null && after[key] == null);
      if (gone) return `desaparecen las líneas de ${gone.name} de ${month}, ya publicadas`;
      if (Math.abs(totalOf(after) / totalOf(before) - 1) > 0.05) return `el total de ${month}, ya publicado, cambia de ${totalOf(before)} a ${totalOf(after)}`;
    }
  }
  const bytes = Buffer.byteLength(serialize(data));
  if (bytes > MAX_BYTES) return `el fichero pesa ${bytes} bytes, más de ${MAX_BYTES}`;
  return null;
}

/** Los meses ya publicados que la fuente ha corregido. */
export const revisedMonths = (data, published) =>
  published.months.filter((_, i) => TECHNOLOGIES.some(({ key }) => published.spain[key][i] !== data.spain[key][i]));

/** Una serie o una provincia por línea, para que los cambios se lean bien en git. */
export function serialize(data) {
  const lines = (object) =>
    `{\n${Object.entries(object)
      .map(([key, value]) => `${JSON.stringify(key)}:${JSON.stringify(value)}`)
      .join(",\n")}\n}`;
  return `{\n${Object.entries(data)
    .map(([key, value]) => `"${key}":${key === "spain" || key === "provinces" ? lines(value) : JSON.stringify(value)}`)
    .join(",\n")}\n}\n`;
}
