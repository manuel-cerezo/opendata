// Lógica pura de los delitos conocidos por provincia (OD-62): de las tablas del Portal Estadístico de
// Criminalidad y de la población del INE al JSON que sirve la web.
import { CRIME_START, CRIME_TYPES, QUARTER_ENDS } from "../src/constants/crime.ts";

const PORTAL = "https://estadisticasdecriminalidad.ses.mir.es/publico/portalestadistico";

export const SOURCE = {
  publisher: "Portal Estadístico de Criminalidad (Ministerio del Interior)",
  title: "Balances trimestrales de criminalidad",
  url: `${PORTAL}/balances.html`,
  method: `${PORTAL}/metodologia.html`,
  terms: `${PORTAL}/avisoLegal.html`,
  population: "INE, Estadística Continua de Población",
  populationUrl: "https://www.ine.es/jaxiT3/Tabla.htm?t=56945",
  changes:
    "Datos provisionales. Tasas por 1.000 habitantes calculadas por opendata.manuelcerezo.com, con la población a 1 de enero de cada año. El ministerio no participa ni las respalda.",
};

/** Más peso que este no se publica: hoy son unos 23 KB. */
export const MAX_BYTES = 45_000;

/** Cómo llama el fichero a cada provincia, por código del INE. No han cambiado desde 2016. */
const PROVINCE_NAMES = {
  "01": "Araba/Álava", "02": "Albacete", "03": "Alicante/Alacant", "04": "Almería", "05": "Ávila", "06": "Badajoz",
  "07": "Balears (Illes)", "08": "Barcelona", "09": "Burgos", 10: "Cáceres", 11: "Cádiz", 12: "Castellón/Castelló",
  13: "Ciudad Real", 14: "Córdoba", 15: "Coruña (A)", 16: "Cuenca", 17: "Girona", 18: "Granada", 19: "Guadalajara",
  20: "Gipuzkoa", 21: "Huelva", 22: "Huesca", 23: "Jaén", 24: "León", 25: "Lleida", 26: "Rioja (La)", 27: "Lugo",
  28: "Madrid", 29: "Málaga", 30: "Murcia", 31: "Navarra", 32: "Ourense", 33: "Asturias", 34: "Palencia",
  35: "Palmas (Las)", 36: "Pontevedra", 37: "Salamanca", 38: "Santa Cruz de Tenerife", 39: "Cantabria", 40: "Segovia",
  41: "Sevilla", 42: "Soria", 43: "Tarragona", 44: "Teruel", 45: "Toledo", 46: "Valencia/València", 47: "Valladolid",
  48: "Bizkaia", 49: "Zamora", 50: "Zaragoza", 51: "Ceuta", 52: "Melilla",
};
/** Los códigos en orden: los de dos cifras sin cero delante serían claves numéricas e irían antes. */
export const CODES = Object.keys(PROVINCE_NAMES).sort();
const PLACES = new Map([
  ["Total Nacional", "spain"],
  // Los tres nombres que ha tenido lo que ocurrió fuera de España: no es de ninguna provincia.
  ...["Extranjera", "Fuera de España", "En el extranjero"].map((name) => [name, "abroad"]),
  ...Object.entries(PROVINCE_NAMES).map(([code, name]) => [name, code]),
]);
export const PLACE_KEYS = ["spain", "abroad", ...CODES];

const sum = (values) => values.reduce((a, b) => a + b, 0);
const spaces = (text) => text.replace(/\s+/g, " ").trim();

/** Los balances que ofrece la portada, el más reciente primero: [{ year: 2026, quarter: 3 }, …]. */
export function findBalances(html) {
  const found = new Set([...html.matchAll(/path=\/DatosBalanceAnt\/(20\d\d)([1-4])\//g)].map(([, year, quarter]) => `${year}${quarter}`));
  if (!found.size) throw new Error("la portada no enlaza ningún balance");
  return [...found]
    .sort()
    .reverse()
    .map((code) => ({ year: Number(code.slice(0, 4)), quarter: Number(code[4]) }));
}

/** La tabla de provincias de un balance: su dirección de descarga, relativa a /sec/, y cuándo se modificó. */
export function findTable(html, year) {
  // Cada tabla va con su fecha delante y su título detrás.
  const tables = [
    ...html.matchAll(/(\d\d)\/(\d\d)\/(\d{4})(?:(?!\d\d\/\d\d\/\d{4})[\s\S])*?Tabla\.htm\?path=\/(\w+)\/l0\/&amp;file=(\d+)\.px[^>]*>([^<]*)</g),
  ].filter(([, , , , , , title]) => /\.\s*Provincias\s*$/.test(title));
  if (tables.length !== 1) throw new Error(`hay ${tables.length} tablas de provincias en el balance de ${year}`);
  const [, day, month, modified, folder, file, title] = tables[0];
  if (!title.includes(String(year))) throw new Error(`la tabla de ${year} se titula «${spaces(title)}»`);
  return { path: `jaxiPx/files/_px/es/csv_bdsc/${folder}/l0/${file}.csv_bdsc?nocab=1`, updated: `${modified}-${month}-${day}` };
}

// «Enero-marzo 2016», «Enero-Septiembre2016» y hasta «Enero-diiciembre 2020».
const QUARTER_MONTHS = [/^mar/, /^jun/, /^sep/, /^di/];

/** «enero-septiembre 2026» → { year: 2026, quarter: 3 }; null si es una variación. */
export function parsePeriod(text) {
  const match = /^enero-([a-z]+?)\s*(20\d\d)$/.exec(spaces(text).toLowerCase());
  const quarter = match ? QUARTER_MONTHS.findIndex((month) => month.test(match[1])) + 1 : 0;
  if (quarter) return { year: Number(match[2]), quarter };
  if (/^variaci/i.test(text.trim())) return null;
  throw new Error(`periodo desconocido: «${text}»`);
}

/** «1.880.909» → 1880909. Lo que no sea un número entero es un error: nunca se toma por cero. */
export function parseCount(text) {
  if (!/^\d{1,3}(\.\d{3})*$/.test(text)) throw new Error(`número raro: «${text}»`);
  return Number(text.replaceAll(".", ""));
}

/**
 * El CSV de un balance (separado por «;»): { 2025: { spain: { "8. hurtos": 480170, … }, "01": … }, 2026: … },
 * con los tipos como los nombra el fichero, en minúsculas. Sin las variaciones, que se calculan aparte.
 */
export function readTable(text, quarter) {
  const [header, ...lines] = text.replace(/^\uFEFF/, "").trim().split(/\r?\n/);
  if (!/^Provincias;Tipología penal;Periodos:?;Total$/.test(header)) throw new Error(`la tabla tiene otras columnas: ${header}`);
  const years = {};
  for (const line of lines) {
    const cells = line.split(";");
    if (cells.length !== 4) throw new Error(`fila rara: ${line}`);
    const [place, type, periodText, value] = cells.map(spaces);
    const key = PLACES.get(place);
    if (!key) throw new Error(`provincia desconocida: «${place}»`);
    const period = parsePeriod(periodText);
    if (!period) continue;
    if (period.quarter !== quarter) throw new Error(`se esperaba el trimestre ${quarter} y viene «${periodText}»`);
    const types = ((years[period.year] ??= {})[key] ??= {});
    if (type.toLowerCase() in types) throw new Error(`fila repetida: ${line}`);
    types[type.toLowerCase()] = parseCount(value);
  }
  return years;
}

/** Cómo se llamaba el total en las tablas de 2016 y en las siguientes. */
const totalOf = (types, where) => {
  const names = Object.keys(types).filter((name) => /total infracciones penales|delitos y faltas/.test(name));
  if (names.length !== 1) throw new Error(`${where} no tiene un total claro`);
  return types[names[0]];
};

/** Los tipos de una provincia, en el orden de CRIME_TYPES. Si el ministerio cambia las categorías, falla. */
function typesOf(types, where) {
  const known = new Set(CRIME_TYPES.map(({ source }) => source));
  const extra = Object.keys(types).filter((name) => !known.has(name));
  const missing = CRIME_TYPES.filter(({ source }) => !(source in types)).map(({ source }) => source);
  if (extra.length || missing.length) {
    throw new Error(`han cambiado las categorías (${where}): faltan ${missing.join(", ") || "0"} y sobran ${extra.join(", ") || "0"}`);
  }
  return CRIME_TYPES.map(({ source }) => types[source]);
}

/** { spain: { 2016: 46440099, … }, "01": … }: la población a 1 de enero, de la tabla 56945 del INE (con `tip=AM`). */
export function readPopulation(raw) {
  if (!Array.isArray(raw)) throw new Error("el INE no da la población");
  return Object.fromEntries(
    raw.map((serie) => {
      const place = serie.MetaData?.find((m) => m.T3_Variable === "Provincias" || m.T3_Variable === "Total Nacional");
      const key = place?.Codigo === "00" ? "spain" : place?.Codigo;
      if (!PLACE_KEYS.includes(key)) throw new Error(`población de un sitio desconocido: ${serie.Nombre}`);
      const january = serie.Data.filter((d) => String(d.Fecha).slice(5, 10) === "01-01" && Number.isInteger(d.Valor));
      return [key, Object.fromEntries(january.map((d) => [d.Anyo, d.Valor]))];
    }),
  );
}

/**
 * El JSON de la web. `tables` son las tablas del mismo trimestre de cada año, por año: { 2017: readTable(…), … }.
 * De cada año se toma la cifra de la tabla del año siguiente, que ya viene revisada; del último, la suya.
 */
export function buildCrime({ year, quarter, updated, tables, population }) {
  const years = Array.from({ length: year - CRIME_START + 1 }, (_, i) => CRIME_START + i);
  const at = (y, place) => {
    const types = tables[Math.min(y + 1, year)]?.[y]?.[place];
    if (!types) throw new Error(`falta ${place} en ${y}`);
    return types;
  };
  const people = (place) =>
    years.map((y) => {
      const value = population[place]?.[y];
      if (!value) throw new Error(`el INE aún no da la población de ${place} a 1 de enero de ${y}`);
      return value;
    });
  const place = (key) => ({
    ...(key === "abroad" ? {} : { population: people(key) }),
    total: years.map((y) => totalOf(at(y, key), `${key} en ${y}`)),
    before: typesOf(at(year - 1, key), `${key} en ${year - 1}`),
    now: typesOf(at(year, key), `${key} en ${year}`),
  });
  return {
    source: SOURCE,
    updated,
    year,
    quarter,
    until: `${year}-${QUARTER_ENDS[quarter - 1]}`,
    years,
    types: CRIME_TYPES.map(({ key }) => key),
    spain: place("spain"),
    abroad: place("abroad"),
    provinces: Object.fromEntries(CODES.map((code) => [code, place(code)])),
  };
}

const TYPE_INDEX = new Map(CRIME_TYPES.map(({ key }, i) => [key, i]));
/** Los tipos que suman otro. Los robos con fuerza no: solo se distinguen los que son en casas. */
const ADD_UP = ["total", "conventional", "sexual", "cyber"].map((parent) => ({
  parent,
  children: CRIME_TYPES.filter((t) => t.parent === parent).map((t) => t.key),
}));

/** Motivo para NO publicar los datos, o null si son completos y razonables. */
export function findProblem(data, published) {
  const { year, quarter, years, spain, abroad, provinces } = data;
  const entries = Object.entries(provinces);
  if (entries.length !== CODES.length) return `hay ${entries.length} provincias, no ${CODES.length}`;
  const all = [["España", spain], ["el extranjero", abroad], ...entries];
  for (const [name, p] of all) {
    if (p.total.length !== years.length || p.before.length !== CRIME_TYPES.length || p.now.length !== CRIME_TYPES.length) return `a ${name} le faltan datos`;
    if (![...p.total, ...p.before, ...p.now].every((v) => Number.isInteger(v) && v >= 0)) return `${name} tiene algo que no es un número de delitos`;
    if (p.now[0] !== p.total.at(-1) || p.before[0] !== p.total.at(-2)) return `el total de ${name} no es el mismo en la serie y en los tipos`;
    for (const [when, counts] of [[year - 1, p.before], [year, p.now]]) {
      const of = (key) => counts[TYPE_INDEX.get(key)];
      for (const { parent, children } of ADD_UP) {
        if (sum(children.map(of)) !== of(parent)) return `en ${name}, en ${when}, las partes de «${parent}» suman ${sum(children.map(of))} y no ${of(parent)}`;
      }
      if (of("homeBurglary") > of("burglary")) return `en ${name}, en ${when}, hay más robos en casas que en total`;
    }
  }

  // Las provincias y lo ocurrido en el extranjero suman exactamente lo de España en todas las tablas.
  const parts = [abroad, ...entries.map(([, p]) => p)];
  for (const [i, y] of years.entries()) {
    const total = sum(parts.map((p) => p.total[i]));
    if (total !== spain.total[i]) return `en ${y} las provincias suman ${total} delitos y España tiene ${spain.total[i]}`;
    const people = sum(entries.map(([, p]) => p.population[i]));
    // El INE redondea cada provincia por su lado.
    if (Math.abs(people - spain.population[i]) > 100) return `en ${y} las provincias suman ${people} habitantes y España tiene ${spain.population[i]}`;
  }
  for (const [i, { key }] of CRIME_TYPES.entries()) {
    for (const when of ["before", "now"]) {
      const total = sum(parts.map((p) => p[when][i]));
      if (total !== spain[when][i]) return `en «${key}» las provincias suman ${total} y España tiene ${spain[when][i]}`;
    }
  }

  // Entre 2016 y 2026, España ha estado entre 37 y 51 al año por 1.000 habitantes y ninguna provincia ha pasado de 100.
  for (const [name, p] of [["España", spain], ...entries]) {
    for (const [i, y] of years.entries()) {
      const yearly = (p.total[i] / p.population[i]) * 1000 * (4 / quarter);
      if (yearly < 8 || yearly > (name === "España" ? 100 : 200)) return `en ${name}, en ${y}, saldrían ${yearly.toFixed(1)} delitos al año por 1.000 habitantes`;
    }
  }
  // El mayor salto de España entre dos años ha sido del 28 % (tras la pandemia).
  const change = (p) => Math.abs(p.now[0] / p.before[0] - 1);
  if (change(spain) > 0.35) return `en España el total cambia de ${spain.before[0]} a ${spain.now[0]} en un año`;
  const jump = entries.find(([, p]) => change(p) > 0.6);
  if (jump) return `en la provincia ${jump[0]} el total cambia de ${jump[1].before[0]} a ${jump[1].now[0]} en un año`;

  if (published) {
    if (year * 10 + quarter < published.year * 10 + published.quarter) return `es el trimestre ${quarter} de ${year}, anterior al publicado`;
    if (year === published.year && quarter === published.quarter) {
      if (data.updated < published.updated) return `la tabla es del ${data.updated}, anterior a la publicada`;
      // Las cifras se corrigen, pero nunca más de un 1,5 %.
      const revised = years.findIndex((_, i) => Math.abs(spain.total[i] / published.spain.total[i] - 1) > 0.05);
      if (revised >= 0) return `el total de ${years[revised]} pasa de ${published.spain.total[revised]} a ${spain.total[revised]}`;
    }
  }
  const bytes = Buffer.byteLength(serialize(data));
  if (bytes > MAX_BYTES) return `el fichero pesa ${bytes} bytes, más de ${MAX_BYTES}`;
  return null;
}

/** Una provincia por línea, para que los cambios se lean bien en git. */
export function serialize(data) {
  // En una lista aparte: un objeto pondría «10» delante de «01».
  const provinces = CODES.filter((code) => data.provinces[code])
    .map((code) => `"${code}":${JSON.stringify(data.provinces[code])}`)
    .join(",\n");
  return `{\n${Object.entries(data)
    .map(([key, value]) => `"${key}":${key === "provinces" ? `{\n${provinces}\n}` : JSON.stringify(value)}`)
    .join(",\n")}\n}\n`;
}
