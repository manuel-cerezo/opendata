// Lógica pura de la población del padrón por municipio (OD-80): de la tabla 29005 del INE
// (operación DPOP) a los JSON que sirve la web. La población va año a año; los hombres y las
// mujeres, solo el último.

export const TABLE = 29005;

export const SOURCE = {
  publisher: "Instituto Nacional de Estadística (INE)",
  title: "Cifras oficiales de población de los municipios españoles: Revisión del Padrón Municipal",
  url: "https://www.ine.es/dyngs/INEbase/operacion.htm?c=Estadistica_C&cid=1254736177011&idp=1254734710990",
  table: `https://www.ine.es/jaxiT3/Tabla.htm?t=${TABLE}`,
  license: "CC BY 4.0",
  licenseUrl: "https://www.ine.es/dyngs/AYU/index.htm?cid=125",
};

/** El primer año de la tabla. En 1997 no hubo revisión del padrón: ese año no existe. */
export const SINCE = 1996;
const WITHOUT_REVISION = [1997];

export const PROVINCE_CODES = Array.from({ length: 52 }, (_, i) => String(i + 1).padStart(2, "0"));

// Los identificadores de la API del INE.
const MUNICIPALITY_VARIABLE = 19;
const YEARLY = 28;
/** Las tres series de cada municipio, por el valor de la variable 18 que las pide y el nombre que llevan. */
export const TOTAL = { id: 451, name: "Total" };
export const MEN = { id: 452, name: "Hombres" };
export const WOMEN = { id: 453, name: "Mujeres" };

/** Cuántos municipios trae el resumen, los más grandes y los más pequeños. */
const LARGEST = 10;
const SMALLEST = 5;

/** Municipios con dato en un año: de 1996 a 2026, entre 8.096 y 8.132. */
const MIN_MUNICIPALITIES = 8_050;
const MAX_MUNICIPALITIES = 8_250;
/** Los que se crean o se fusionan de un año al siguiente: siete, como mucho, hasta 2026. */
const MAX_NEW_OR_GONE = 25;
const MAX_SPAIN = 70_000_000;
const MIN_SPAIN = 35_000_000;
const MAX_MUNICIPALITY = 6_000_000;
/** Cambio en un año: el mayor ha sido del 2,3 % en España y del 16,4 % en una provincia (Melilla, en 2000). */
const MAX_SPAIN_CHANGE = 0.04;
const MAX_PROVINCE_CHANGE = 0.2;
/** Y en el último año, en un municipio de cierto tamaño: del 7 % en 2026 (Alovera). */
const LARGE = 10_000;
const MAX_LARGE_CHANGE = 0.4;
/** De los valores ya publicados, cuántos pueden cambiar: son cifras definitivas. */
const MAX_REVISED = 0.01;
/** De los municipios, cuántos pueden ir sin hombres y mujeres, o con unos que no sumen el total: ninguno en 2026. */
const MAX_ODD_SEXES = 0.01;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** «Fri Dec 04 11:00:00 CET 2026», como escribe las fechas la API, a «2026-12-04». */
export function modifiedDate(text) {
  const [, month, day, year] = /^\w{3} (\w{3}) (\d{2}) [\d:]+ \w+ (\d{4})$/.exec(text ?? "") ?? [];
  if (!MONTHS.includes(month)) throw new Error(`el INE da una fecha rara: «${text}»`);
  return `${year}-${String(MONTHS.indexOf(month) + 1).padStart(2, "0")}-${day}`;
}

const ARTICLES = new Set(["el", "la", "los", "las", "l'", "els", "les", "es", "sa", "ses", "a", "o", "as", "os"]);

function naturalSide(side) {
  const text = side.replace(/\s+/g, " ").trim();
  const comma = text.lastIndexOf(", ");
  const article = text.slice(comma + 2);
  // «Cruïlles, Monells i Sant Sadurní de l'Heura» lleva comas y ningún artículo detrás.
  if (comma === -1 || !ARTICLES.has(article.toLowerCase())) return text;
  const name = `${article}${article.endsWith("'") ? "" : " "}${text.slice(0, comma)}`;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/**
 * El nombre en su orden natural: «Coruña, A» → «A Coruña», «Hospitalet de Llobregat, L'» →
 * «L'Hospitalet de Llobregat». En los bilingües, cada parte: «Vila Joiosa, la/Villajoyosa» →
 * «La Vila Joiosa/Villajoyosa».
 */
export const naturalName = (name) => name.split("/").map(naturalSide).join("/");

/** Los años de la serie, del primero a `last`, sin los que no tuvieron revisión. */
export const yearsUntil = (last) =>
  Array.from({ length: last - SINCE + 1 }, (_, i) => SINCE + i).filter((year) => !WITHOUT_REVISION.includes(year));

/** Una tabla del INE, con la serie `kind` de cada municipio: por su código, `{ name, values }`, y los valores por año. */
function readSeries(table, kind) {
  if (!Array.isArray(table)) throw new Error(`el INE no devuelve la tabla: ${JSON.stringify(table)?.slice(0, 120)}`);
  const found = new Map();
  for (const { COD, Nombre, MetaData = [], Data = [] } of table) {
    const place = MetaData.find((m) => m.FK_Variable === MUNICIPALITY_VARIABLE);
    if (!/^\d{5}$/.test(place?.Codigo ?? "")) throw new Error(`la serie ${COD} no dice de qué municipio es`);
    if (!Nombre.includes(`. ${kind.name}. Total habitantes. `)) throw new Error(`la serie ${COD} no es «${kind.name}» del total de habitantes`);
    if (found.has(place.Codigo)) throw new Error(`se repite el municipio ${place.Codigo}`);
    const values = new Map();
    for (const { Anyo, FK_Periodo, Valor } of Data) {
      if (FK_Periodo !== YEARLY) throw new Error(`la serie ${COD} no es anual`);
      if (values.has(Anyo)) throw new Error(`la serie ${COD} repite ${Anyo}`);
      if (typeof Valor === "number") values.set(Anyo, Valor);
    }
    found.set(place.Codigo, { name: naturalName(place.Nombre), values });
  }
  return found;
}

/**
 * La tabla del INE (DATOS_TABLA con tip=M, solo los totales) como `{ years, municipalities }`,
 * con cada municipio por su código: `{ name, population }`, y la población paralela a `years`.
 * Lo que falta es `null`, nunca un cero. Los códigos sin ningún dato (dos, de municipios que ya
 * no existían en 1996) se quedan fuera.
 */
export function readTable(table) {
  const found = readSeries(table, TOTAL);
  let last = SINCE;
  for (const [code, { values }] of found) {
    if (values.size === 0) found.delete(code);
    else last = Math.max(last, ...values.keys());
  }

  const years = yearsUntil(last);
  const municipalities = {};
  // Los códigos se ordenan como texto: con números por claves, JavaScript pondría «10001» antes que «01001».
  for (const code of [...found.keys()].sort()) {
    const { name, values } = found.get(code);
    const odd = [...values.keys()].find((year) => !years.includes(year));
    if (odd !== undefined) throw new Error(`el municipio ${code} trae el año ${odd}, que no debería existir`);
    municipalities[code] = { name, population: years.map((year) => values.get(year) ?? null) };
  }
  return { years, municipalities };
}

/**
 * Los mismos datos con los hombres y las mujeres del último año (`sexes: [hombres, mujeres]`), de
 * sus dos tablas. Si falta uno de los dos, o es de otro año, `null`: ni un cero ni una resta.
 */
export function withSexes({ years, municipalities }, menTable, womenTable) {
  const last = years.at(-1);
  const [men, women] = [readSeries(menTable, MEN), readSeries(womenTable, WOMEN)];
  const sexesOf = (code) => {
    const sexes = [men, women].map((series) => series.get(code)?.values.get(last) ?? null);
    return sexes.includes(null) ? null : sexes;
  };
  return {
    years,
    municipalities: Object.fromEntries(Object.entries(municipalities).map(([code, m]) => [code, { ...m, sexes: sexesOf(code) }])),
  };
}

/** Los municipios con población el último año y sin hombres y mujeres, o con unos que no la suman. */
export const oddSexes = ({ municipalities }) =>
  Object.entries(municipalities).filter(([, { population, sexes }]) => population.at(-1) !== null && (!sexes || sexes[0] + sexes[1] !== population.at(-1)));

const sum = (rows, i) => rows.reduce((total, { population }) => total + (population[i] ?? 0), 0);
const withData = (rows, i) => rows.filter(({ population }) => population[i] != null).length;
const inProvince = ({ municipalities }, province) =>
  Object.entries(municipalities)
    .filter(([code]) => code.startsWith(province))
    .map(([, m]) => m);

/** Primer salto de un año al siguiente mayor que `limit`, o null. */
function oddChange(values, years, limit) {
  const i = values.findIndex((v, i) => i > 0 && Math.abs(v / values[i - 1] - 1) > limit);
  return i === -1 ? null : `pasa de ${values[i - 1]} a ${values[i]} habitantes en ${years[i]}`;
}

/** Motivo para NO publicar los datos, o null si son razonables. `today` es la fecha de hoy, en ISO. */
export function findProblem(data, published, today) {
  const { years, municipalities } = data;
  const last = years.at(-1);
  if (last > Number(today.slice(0, 4))) return `llega hasta ${last}, que aún no ha empezado`;
  if (published && last < published.years.at(-1)) return `llega hasta ${last} y ya está publicado ${published.years.at(-1)}`;

  for (const [code, { name, population, sexes }] of Object.entries(municipalities)) {
    const place = `${name} (${code})`;
    if (!PROVINCE_CODES.includes(code.slice(0, 2))) return `${place} no es de ninguna provincia`;
    const odd = population.findIndex((v) => v !== null && (!Number.isInteger(v) || v < 1 || v > MAX_MUNICIPALITY));
    if (odd !== -1) return `${place} trae ${population[odd]} habitantes en ${years[odd]}`;
    if (sexes?.some((v) => !Number.isInteger(v) || v < 0 || v > MAX_MUNICIPALITY)) return `${place} trae ${sexes[0]} hombres y ${sexes[1]} mujeres`;
    const start = population.findIndex((v) => v !== null);
    const end = population.findLastIndex((v) => v !== null);
    const gap = population.findIndex((v, i) => v === null && i > start && i < end);
    if (gap !== -1) return `a ${place} le falta ${years[gap]}`;
    const [before, now] = population.slice(-2);
    if (before >= LARGE && now !== null && Math.abs(now / before - 1) > MAX_LARGE_CHANGE) return `${place} pasa de ${before} a ${now} habitantes en ${last}`;
  }

  const all = Object.values(municipalities);
  for (const [i, year] of years.entries()) {
    const count = withData(all, i);
    if (count < MIN_MUNICIPALITIES || count > MAX_MUNICIPALITIES) return `hay ${count} municipios con dato en ${year}`;
    const total = sum(all, i);
    if (total < MIN_SPAIN || total > MAX_SPAIN) return `España suma ${total} habitantes en ${year}`;
    const moved = i === 0 ? 0 : all.filter(({ population }) => (population[i] === null) !== (population[i - 1] === null)).length;
    if (moved > MAX_NEW_OR_GONE) return `aparecen o desaparecen ${moved} municipios en ${year}`;
  }
  const spain = oddChange(years.map((_, i) => sum(all, i)), years, MAX_SPAIN_CHANGE);
  if (spain) return `España ${spain}`;
  for (const code of PROVINCE_CODES) {
    const rows = inProvince(data, code);
    if (rows.length === 0) return `no hay municipios de la provincia ${code}`;
    const change = oddChange(years.map((_, i) => sum(rows, i)), years, MAX_PROVINCE_CHANGE);
    if (change) return `la provincia ${code} ${change}`;
  }

  const odd = oddSexes(data);
  if (odd.length > all.length * MAX_ODD_SEXES) return `en ${odd.length} municipios faltan los hombres y las mujeres, o no suman el total, como en ${odd[0][1].name} (${odd[0][0]})`;

  if (published) {
    const missing = Object.keys(published.municipalities).filter((code) => !municipalities[code]);
    if (missing.length) return `faltan ${missing.length} municipios ya publicados, como ${published.municipalities[missing[0]].name} (${missing[0]})`;
    const { revised, total } = revisions(data, published);
    if (revised > total * MAX_REVISED) return `cambian ${revised} de los ${total} valores ya publicados`;
  }
  return null;
}

/** Cuántos valores ya publicados son ahora otros. */
export function revisions(data, published) {
  let revised = 0;
  let total = 0;
  for (const [code, { population }] of Object.entries(published.municipalities)) {
    published.years.forEach((year, i) => {
      total++;
      if ((data.municipalities[code]?.population[data.years.indexOf(year)] ?? null) !== population[i]) revised++;
    });
  }
  return { revised, total };
}

const byPopulation = (a, b) => b[2] - a[2] || (a[0] < b[0] ? -1 : 1);

/**
 * El resumen que dibuja /padron sin descargar ningún municipio: España y cada provincia año a año,
 * con cuántos municipios tienen dato el último, y los más grandes y los más pequeños.
 */
export function summary({ years, municipalities }) {
  const all = Object.values(municipalities);
  const place = (rows) => ({ municipalities: withData(rows, years.length - 1), population: years.map((_, i) => sum(rows, i)) });
  const ranking = Object.entries(municipalities)
    .filter(([, { population }]) => population.at(-1) !== null)
    .map(([code, { name, population }]) => [code, name, population.at(-1), population.at(-2)])
    .sort(byPopulation);
  return {
    years,
    spain: place(all),
    provinces: PROVINCE_CODES.map((code) => [code, place(inProvince({ municipalities }, code))]),
    largest: ranking.slice(0, LARGEST),
    smallest: ranking.slice(-SMALLEST).reverse(),
  };
}

/** El índice del buscador: código, nombre y población del último año (null si ya no existe). */
export const searchIndex = ({ municipalities }) =>
  Object.entries(municipalities).sort(byCode).map(([code, { name, population }]) => [code, name, population.at(-1)]);

const byCode = ([a], [b]) => (a < b ? -1 : 1);
const lines = (rows, indent = "    ") => rows.map((row) => `${indent}${row}`).join(",\n");
const pair = ([key, value]) => `${JSON.stringify(key)}: ${JSON.stringify(value)}`;

/** El resumen (padron.json), con una provincia por línea. */
export function serializeSummary(updated, { years, spain, provinces, largest, smallest }) {
  return `{
  "updated": ${JSON.stringify(updated)},
  "source": ${JSON.stringify(SOURCE)},
  "years": ${JSON.stringify(years)},
  "spain": ${JSON.stringify(spain)},
  "provinces": {
${lines(provinces.map(pair))}
  },
  "largest": [
${lines(largest.map((row) => JSON.stringify(row)))}
  ],
  "smallest": [
${lines(smallest.map((row) => JSON.stringify(row)))}
  ]
}
`;
}

/** El índice (padron/municipios.json), con un municipio por línea. */
export const serializeIndex = (year, index) => `{
  "year": ${year},
  "municipalities": [
${lines(index.map((row) => JSON.stringify(row)))}
  ]
}
`;

/** Una provincia (padron/28.json), con un municipio por línea: su nombre, su población cada año y los hombres y mujeres del último. */
export function serializeProvince(province, { years, municipalities }) {
  const rows = Object.entries(municipalities)
    .filter(([code]) => code.startsWith(province))
    .sort(byCode)
    .map(([code, { name, population, sexes }]) => pair([code, [name, population, sexes]]));
  return `{
  "years": ${JSON.stringify(years)},
  "municipalities": {
${lines(rows)}
  }
}
`;
}

/** Lo contrario de `serializeProvince`: los 52 ficheros publicados, como los devuelve `readTable`. */
export function readPublished(files) {
  return {
    years: files[0].years,
    municipalities: Object.fromEntries(
      files.flatMap((file) => Object.entries(file.municipalities).map(([code, [name, population, sexes = null]]) => [code, { name, population, sexes }])),
    ),
  };
}
