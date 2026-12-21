// Lógica pura de los fallecidos en carretera (OD-61): del informe diario de la DGT
// (PDF, cómputo a 24 horas en vías interurbanas, datos provisionales) y de sus
// series históricas anuales (XLSX, datos definitivos) al JSON que sirve la web.
import { strFromU8, unzipSync } from "fflate";

const DGT = "https://www.dgt.es/export/sites/web-DGT/.galleries/downloads/dgt-en-cifras";
/** El informe diario: resumen, meses y días del año. */
export const DAILY_URL = `${DGT}/24h/accidentes-trafico-24h-CC.pdf`;
/** El mismo informe, por provincias. */
export const PROVINCES_URL = `${DGT}/24h/accidentes-trafico-24h-PROV.pdf`;
/** Las series del anuario de un año: sale en primavera u otoño del año siguiente. */
export const yearbookUrl = (year) =>
  `${DGT}/publicaciones/Series-Historicas-Anuario-Accidentes/Series-Historicas-Anuario-Accidentes-${year}.xlsx`;

/** La primera fila de las series del anuario. */
export const FIRST_YEAR = 1993;

/** Nombre de la provincia en las tablas de la DGT → código del INE. */
const PROVINCE_CODES = {
  "Araba/Álava": "01",
  Albacete: "02",
  "Alicante/Alacant": "03",
  Almería: "04",
  Ávila: "05",
  Badajoz: "06",
  "Balears (Illes)": "07",
  Barcelona: "08",
  Burgos: "09",
  Cáceres: "10",
  Cádiz: "11",
  "Castellón/Castelló": "12",
  "Ciudad Real": "13",
  Córdoba: "14",
  "Coruña (A)": "15",
  Cuenca: "16",
  Girona: "17",
  Granada: "18",
  Guadalajara: "19",
  Gipuzkoa: "20",
  Huelva: "21",
  Huesca: "22",
  Jaén: "23",
  León: "24",
  Lleida: "25",
  "Rioja (La)": "26",
  Lugo: "27",
  Madrid: "28",
  Málaga: "29",
  Murcia: "30",
  Navarra: "31",
  Ourense: "32",
  Asturias: "33",
  Palencia: "34",
  "Palmas (Las)": "35",
  Pontevedra: "36",
  Salamanca: "37",
  "Santa Cruz de Tenerife": "38",
  Cantabria: "39",
  Segovia: "40",
  Sevilla: "41",
  Soria: "42",
  Tarragona: "43",
  Teruel: "44",
  Toledo: "45",
  "Valencia/València": "46",
  Valladolid: "47",
  Bizkaia: "48",
  Zamora: "49",
  Zaragoza: "50",
  Ceuta: "51",
  Melilla: "52",
};

/** Las 52 provincias, con Ceuta y Melilla. */
export const PROVINCE_COUNT = Object.keys(PROVINCE_CODES).length;

const clean = (text) => String(text).normalize("NFC").replace(/\s+/g, " ").trim();

/** Código del INE de un nombre de la DGT, o null. */
export function provinceCode(name) {
  return PROVINCE_CODES[clean(name)] ?? null;
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const SHORT_MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** «Enero» o «Ene.» → 0. */
function monthIndex(text) {
  const word = clean(text).toLowerCase().replace(/\.$/, "");
  const i = MONTHS.indexOf(word);
  return i >= 0 ? i : SHORT_MONTHS.indexOf(word);
}

const pad = (n) => String(n).padStart(2, "0");

// ---------------------------------------------------------------- El PDF diario

/**
 * Las líneas de texto de cada página, de arriba abajo, con sus trozos de izquierda
 * a derecha. `pages` es lo que devuelve readPdf de scripts/pdf.mjs.
 */
export function pdfLines(pages) {
  return pages.map(({ texts }) => {
    const lines = [];
    for (const text of [...texts].sort((a, b) => a.y1 - b.y1 || a.x0 - b.x0)) {
      const line = lines.find((l) => Math.abs(l.y - text.y1) < 2);
      if (line) line.cells.push(text);
      else lines.push({ y: text.y1, cells: [text] });
    }
    return lines.map((l) => l.cells.sort((a, b) => a.x0 - b.x0).map((c) => c.str));
  });
}

/** «-326», «1015» o «1.015» → número; «-7%» y lo demás → null. */
function integer(text) {
  const value = clean(text).replace(/\./g, "");
  return /^-?\d+$/.test(value) ? Number(value) : null;
}

/** Fecha de los datos, de «hasta el 16 de diciembre de 2026.»: "2026-12-16". */
export function readUntil(lines) {
  for (const line of lines) {
    const match = clean(line.join(" ")).match(/hasta el (\d{1,2}) de ([a-zá-ú]+) de (\d{4})/i);
    if (!match) continue;
    const month = monthIndex(match[2]);
    if (month < 0) throw new Error(`mes desconocido en «${line.join(" ")}»`);
    return `${match[3]}-${pad(month + 1)}-${pad(Number(match[1]))}`;
  }
  throw new Error("el informe no dice hasta qué día llega");
}

/** El primer bloque de filas que empieza por un mes, a partir del título que contiene `title`. */
function monthRows(lines, title) {
  const start = lines.findIndex((line) => clean(line.join(" ")).includes(title));
  if (start < 0) throw new Error(`no está la tabla «${title}»`);
  const rows = [];
  for (const line of lines.slice(start + 1)) {
    const month = monthIndex(line[0]);
    if (month < 0) {
      if (rows.length) break;
      continue;
    }
    rows.push({ month, values: line.slice(1).map(integer) });
  }
  return rows;
}

/**
 * Fallecidos, siniestros mortales y heridos hospitalizados de cada mes del año
 * anterior y del actual, del informe resumen (accidentes-trafico-24h-CC.pdf).
 * Los meses que aún no han llegado solo traen el año anterior.
 */
export function readDaily(pages) {
  const lines = pdfLines(pages).flat();
  const until = readUntil(lines);
  const year = Number(until.slice(0, 4));
  const empty = () => Array(12).fill(null);
  const out = {
    until,
    year,
    current: { deaths: empty(), fatalCrashes: empty(), hospitalized: empty() },
    previous: { deaths: empty(), fatalCrashes: empty(), hospitalized: empty() },
  };

  // Siniestros y fallecidos: 8 cifras (cada año, y su acumulado) o 4 (solo el anterior).
  const deaths = monthRows(lines, "Fallecidos por meses");
  if (deaths.length !== 12) throw new Error(`la tabla de fallecidos por meses trae ${deaths.length} meses`);
  for (const { month, values } of deaths) {
    if (values.some((v) => v === null)) throw new Error(`cifras raras en el mes ${month + 1} de los fallecidos`);
    if (values.length === 8) {
      [out.previous.fatalCrashes[month], out.current.fatalCrashes[month]] = values;
      [out.previous.deaths[month], out.current.deaths[month]] = values.slice(4);
    } else if (values.length === 4) {
      out.previous.fatalCrashes[month] = values[0];
      out.previous.deaths[month] = values[2];
    } else throw new Error(`el mes ${month + 1} de los fallecidos trae ${values.length} cifras`);
  }
  checkRunningTotals(deaths, "fallecidos");

  // Heridos hospitalizados: 4 cifras o 2.
  const injured = monthRows(lines, "Heridos hospitalizados por meses");
  if (injured.length !== 12) throw new Error(`la tabla de heridos por meses trae ${injured.length} meses`);
  for (const { month, values } of injured) {
    if (values.some((v) => v === null)) throw new Error(`cifras raras en el mes ${month + 1} de los heridos`);
    if (values.length === 4) [out.previous.hospitalized[month], out.current.hospitalized[month]] = values;
    else if (values.length === 2) out.previous.hospitalized[month] = values[0];
    else throw new Error(`el mes ${month + 1} de los heridos trae ${values.length} cifras`);
  }
  return out;
}

/** Los acumulados de la tabla deben ser la suma de los meses: así sabemos que las columnas están en su sitio. */
function checkRunningTotals(rows, what) {
  const sums = [0, 0, 0, 0];
  for (const { month, values } of rows) {
    // [siniestros año anterior, actual, acumulados anterior, actual, fallecidos anterior, actual, acumulados anterior, actual]
    const pairs = values.length === 8 ? [[0, 2], [1, 3], [4, 6], [5, 7]] : [[0, 1], [2, 3]];
    pairs.forEach(([value, total], i) => {
      const slot = values.length === 8 ? i : i * 2;
      sums[slot] += values[value];
      if (sums[slot] !== values[total]) throw new Error(`los acumulados de ${what} no cuadran en el mes ${month + 1}`);
    });
  }
}

/**
 * Siniestros mortales, fallecidos y heridos hospitalizados de cada provincia en lo
 * que va de año y en el mismo periodo del anterior (accidentes-trafico-24h-PROV.pdf).
 */
export function readProvinces(pages) {
  const lines = pdfLines(pages).flat();
  const until = readUntil(lines);
  const provinces = {};
  let total = null;
  let totalInjured = null;
  let table = null;
  for (const line of lines) {
    const text = clean(line.join(" "));
    if (text.startsWith("Fallecidos por provincias")) table = "deaths";
    else if (text.startsWith("Heridos hospitalizados por provincias")) table = "injured";
    if (!table) continue;
    // El nombre, por si el PDF lo parte en trozos: hasta la primera cifra.
    const first = line.findIndex((cell) => integer(cell) !== null);
    if (first < 1) continue;
    const name = clean(line.slice(0, first).join(" "));
    const values = line.slice(first).map(integer);
    if (name === "TOTAL") {
      if (table === "deaths") total = { fatalCrashes: [values[0], values[1]], deaths: [values[3], values[4]] };
      else totalInjured = [values[0], values[1]];
      continue;
    }
    const code = provinceCode(name);
    if (!code) continue;
    const province = (provinces[code] ??= {});
    if (table === "deaths") {
      if (values.length !== 6 || [0, 1, 3, 4].some((i) => values[i] === null)) throw new Error(`fila rara de fallecidos: «${text}»`);
      province.fatalCrashes = [values[0], values[1]];
      province.deaths = [values[3], values[4]];
    } else {
      if (values.length !== 3 || values[0] === null || values[1] === null) throw new Error(`fila rara de heridos: «${text}»`);
      province.hospitalized = [values[0], values[1]];
    }
  }
  if (!total || !totalInjured) throw new Error("faltan los totales de las provincias");
  return { until, provinces, total: { ...total, hospitalized: totalInjured } };
}

// ---------------------------------------------------------------- El anuario

const unescapeXml = (text) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, "&");

/** Las hojas que se piden de un XLSX, como filas de celdas (texto o número; vacías, undefined). */
export function readXlsx(bytes, wanted) {
  const zip = unzipSync(bytes, {
    filter: (file) => file.originalSize < 20_000_000 && /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(file.name),
  });
  const read = (name) => (zip[name] ? strFromU8(zip[name]) : "");
  const strings = [...read("xl/sharedStrings.xml").matchAll(/<si>([\s\S]*?)<\/si>/g)].map(([, si]) =>
    unescapeXml([...si.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(([, t]) => t).join("")),
  );
  const targets = Object.fromEntries(
    [...read("xl/_rels/workbook.xml.rels").matchAll(/<Relationship\b[^>]*>/g)].map(([tag]) => [
      tag.match(/\bId="([^"]+)"/)?.[1],
      tag.match(/\bTarget="([^"]+)"/)?.[1],
    ]),
  );
  const sheets = {};
  for (const [tag] of read("xl/workbook.xml").matchAll(/<sheet\b[^>]*>/g)) {
    const name = unescapeXml(tag.match(/\bname="([^"]+)"/)?.[1] ?? "");
    if (!wanted.includes(name)) continue;
    const target = targets[tag.match(/\br:id="([^"]+)"/)?.[1]];
    if (!target) continue;
    const xml = read(target.startsWith("/") ? target.slice(1) : `xl/${target}`);
    const rows = [];
    for (const [, row] of xml.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
      const cells = [];
      for (const [, attrs, body = ""] of row.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const ref = attrs.match(/\br="([A-Z]+)\d+"/)?.[1];
        if (!ref) continue;
        const column = [...ref].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
        const type = attrs.match(/\bt="([^"]+)"/)?.[1];
        const raw = body.match(/<v>([\s\S]*?)<\/v>/)?.[1];
        if (type === "s") cells[column] = strings[Number(raw)];
        else if (type === "inlineStr") cells[column] = unescapeXml(body.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1] ?? "");
        else if (type === "str") cells[column] = unescapeXml(raw ?? "");
        else if (raw !== undefined) cells[column] = Number(raw);
      }
      rows.push(cells);
    }
    sheets[name] = rows;
  }
  for (const name of wanted) if (!sheets[name]) throw new Error(`el anuario no trae la hoja ${name}`);
  return sheets;
}

/** Hojas del anuario que se usan. */
export const SHEETS = {
  /** Fallecidos a 24 horas en vías interurbanas, por mes y año. */
  months: "Fallec_24h_I",
  /** Accidentes con víctimas por provincia y año, en todas las vías. */
  crashes: "Acc_Vict_I-U_Provincias",
  /** Fallecidos a 30 días por provincia y año, en todas las vías. */
  deaths: "MU_I-U_Provincias",
};

const isYear = (value) => Number.isInteger(value) && value >= FIRST_YEAR && value < 2100;
const cellYear = (value) => (typeof value === "string" && /^\d{4}$/.test(clean(value)) ? Number(value) : value);

/** Fallecidos de cada mes por año: { "1993": [12 cifras] }, comprobando la columna del total. */
export function readMonthSheet(rows) {
  const header = rows.findIndex((row) => clean(row[0] ?? "").toLowerCase().startsWith("año"));
  if (header < 0 || monthIndex(rows[header][1] ?? "") !== 0) throw new Error("la hoja de meses no tiene la cabecera esperada");
  const years = {};
  for (const row of rows.slice(header + 1)) {
    const year = cellYear(row[0]);
    if (!isYear(year)) continue;
    const months = row.slice(1, 13);
    if (months.length !== 12 || months.some((v) => !Number.isInteger(v) || v < 0)) throw new Error(`el año ${year} no trae los 12 meses`);
    if (months.reduce((a, b) => a + b, 0) !== row[13]) throw new Error(`los meses de ${year} no suman su total`);
    years[year] = months;
  }
  return years;
}

/**
 * Una hoja de provincias por año: { years: [1993…], provinces: { "01": [cifras] }, spain: [cifras] },
 * comprobando que las provincias suman la fila del total.
 */
export function readProvinceSheet(rows) {
  const header = rows.findIndex((row) => clean(row[0] ?? "") === "Provincias");
  if (header < 0) throw new Error("la hoja de provincias no tiene la cabecera esperada");
  const years = rows[header].slice(1).map(cellYear);
  if (!years.length || years.some((y, i) => !isYear(y) || (i > 0 && y !== years[i - 1] + 1))) {
    throw new Error("los años de la hoja de provincias no son seguidos");
  }
  const provinces = {};
  let spain = null;
  for (const row of rows.slice(header + 1)) {
    const name = clean(row[0] ?? "");
    const values = years.map((_, i) => row[i + 1]);
    if (name === "TOTAL") spain = values;
    const code = provinceCode(name);
    if (!code && name !== "TOTAL") continue;
    if (values.some((v) => !Number.isInteger(v) || v < 0)) throw new Error(`cifras raras en «${name}»`);
    if (code) provinces[code] = values;
  }
  if (Object.keys(provinces).length !== PROVINCE_COUNT) throw new Error(`la hoja trae ${Object.keys(provinces).length} provincias`);
  if (!spain) throw new Error("la hoja de provincias no trae el total");
  years.forEach((year, i) => {
    const sum = Object.values(provinces).reduce((a, values) => a + values[i], 0);
    if (sum !== spain[i]) throw new Error(`las provincias suman ${sum} en ${year} y el total dice ${spain[i]}`);
  });
  return { years, provinces, spain };
}

/** Lo que se usa del anuario. */
export function readYearbook(bytes) {
  const sheets = readXlsx(bytes, Object.values(SHEETS));
  const months = readMonthSheet(sheets[SHEETS.months]);
  const crashes = readProvinceSheet(sheets[SHEETS.crashes]);
  const deaths = readProvinceSheet(sheets[SHEETS.deaths]);
  if (crashes.years.join() !== deaths.years.join()) throw new Error("las hojas de provincias no tienen los mismos años");
  return { months, crashes, deaths };
}

// ---------------------------------------------------------------- Los dos PDF, del mismo día

/**
 * La misma dirección, pero sin la copia guardada en la CDN de la DGT (Akamai), que a veces
 * sirve un PDF de días atrás (OD-89): un parámetro nuevo obliga a pedirlo al servidor.
 */
export const uncachedUrl = (url, now = Date.now()) => `${url}?v=${now}`;

/**
 * Días que lo publicado puede quedarse atrás mientras los dos PDF no son del mismo día: si el
 * desfase dura más, la acción falla para que alguien lo mire.
 */
export const MAX_MISMATCH_DAYS = 7;

const daysBetween = (from, to) => (new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86_400_000;

/**
 * Si se pueden publicar el resumen (readDaily) y las provincias (readProvinces): solo si son del
 * mismo día, porque las cifras de España y de cada provincia salen de uno y los meses, del otro.
 * Si no lo son, nunca se mezclan: se queda lo ya publicado (`published`), que es de un solo día y
 * lo dice en la página, y se avisa en el log. Lanza un error si no hay nada publicado o si lo
 * publicado se queda más de MAX_MISMATCH_DAYS días por detrás del PDF más reciente.
 * Devuelve { publish: true } o { publish: false, warning }.
 */
export function pairReports(daily, provinces, published) {
  if (daily.until === provinces.until) return { publish: true };
  const mismatch = `los dos PDF de la DGT no son del mismo día (resumen hasta el ${daily.until}, provincias hasta el ${provinces.until})`;
  if (!published?.until) throw new Error(`${mismatch} y no hay datos publicados que conservar`);
  const newest = daily.until > provinces.until ? daily.until : provinces.until;
  const behind = daysBetween(published.until, newest);
  if (behind > MAX_MISMATCH_DAYS) {
    throw new Error(`${mismatch} y lo publicado (hasta el ${published.until}) se queda ${behind} días atrás`);
  }
  return { publish: false, warning: `${mismatch}: se conservan los datos publicados, hasta el ${published.until}` };
}

// ---------------------------------------------------------------- El JSON

const sum = (values) => values.reduce((a, v) => a + (v ?? 0), 0);
const until = (values, month) => values.slice(0, month + 1);

/**
 * El JSON de la web. `daily` y `provinces` son el informe del día (readDaily y
 * readProvinces) y `yearbook`, el último anuario (readYearbook).
 */
export function buildRoadDeaths({ daily, provinces, yearbook, yearbookYear }) {
  if (daily.until !== provinces.until) throw new Error(`los dos PDF no son del mismo día (${daily.until} y ${provinces.until})`);
  const { year } = daily;
  const month = Number(daily.until.slice(5, 7)) - 1;

  // Meses: los del anuario; los años que aún no tiene, del informe diario (provisionales).
  const months = { ...yearbook.months };
  const provisional = [];
  for (const [y, values] of [
    [year - 1, daily.previous.deaths],
    [year, until(daily.current.deaths, month)],
  ]) {
    if (months[y] || y < FIRST_YEAR) continue;
    months[y] = values;
    provisional.push(y);
  }
  const ordered = Object.fromEntries(Object.keys(months).map(Number).sort((a, b) => a - b).map((y) => [y, months[y]]));

  const pair = (values) => ({ previous: values[0], current: values[1] });
  return {
    until: daily.until,
    year,
    spain: {
      deaths: pair(provinces.total.deaths),
      fatalCrashes: pair(provinces.total.fatalCrashes),
      hospitalized: pair(provinces.total.hospitalized),
    },
    months: ordered,
    provisional,
    yearbook: {
      year: yearbookYear,
      years: yearbook.deaths.years,
      deaths: yearbook.deaths.spain,
      crashes: yearbook.crashes.spain,
    },
    provinces: Object.fromEntries(
      Object.keys(yearbook.deaths.provinces)
        .sort()
        .map((code) => {
          const p = provinces.provinces[code];
          return [
            code,
            {
              deaths: pair(p.deaths),
              fatalCrashes: pair(p.fatalCrashes),
              hospitalized: pair(p.hospitalized),
              yearbook: { deaths: yearbook.deaths.provinces[code], crashes: yearbook.crashes.provinces[code] },
            },
          ];
        }),
    ),
  };
}

/** Motivo para NO publicar los datos, o null si son razonables. */
export function findProblem(data, published, today = new Date()) {
  const { year, until: date, spain, provinces, months, yearbook } = data;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return `fecha rara: ${date}`;
  const age = (today - new Date(`${date}T00:00:00Z`)) / 86_400_000;
  if (age < -1) return `el informe llega hasta el ${date}, que aún no ha pasado`;
  if (published?.until && date < published.until) return `el informe (${date}) es anterior al ya publicado (${published.until})`;

  const codes = Object.keys(provinces);
  if (codes.length !== PROVINCE_COUNT) return `hay ${codes.length} provincias y no ${PROVINCE_COUNT}`;
  for (const what of ["deaths", "fatalCrashes", "hospitalized"]) {
    for (const when of ["previous", "current"]) {
      const total = spain[what][when];
      if (!Number.isInteger(total) || total < 0) return `el total de ${what} (${when}) es raro: ${total}`;
      const added = sum(codes.map((code) => provinces[code][what]?.[when]));
      if (added !== total) return `las provincias suman ${added} ${what} (${when}) y el total dice ${total}`;
    }
  }
  if (spain.fatalCrashes.current > spain.deaths.current) return "hay más siniestros mortales que fallecidos";

  // Los meses del año en curso suman los fallecidos del año.
  const current = months[year];
  if (!current) return `no están los meses de ${year}`;
  if (sum(current) !== spain.deaths.current) return `los meses de ${year} suman ${sum(current)} y el total dice ${spain.deaths.current}`;
  // Un mes de 24 horas en vías interurbanas: nunca menos de 0 ni más de 600 (el récord, de 1989, ronda los 550).
  for (const [y, values] of Object.entries(months)) {
    const odd = values.find((v) => !Number.isInteger(v) || v < 0 || v > 600);
    if (odd !== undefined) return `un mes de ${y} trae ${odd} fallecidos`;
  }
  // Un año entero, comparado con el anterior: más del doble o menos de la mitad es un error.
  const lastYear = months[year - 1];
  if (lastYear?.length === 12) {
    const full = sum(lastYear);
    const before = months[year - 2];
    if (before?.length === 12 && (full > sum(before) * 2 || full < sum(before) / 2)) return `${year - 1} cambia demasiado frente a ${year - 2}`;
  }
  if (yearbook.years.at(-1) !== yearbook.year) return `el anuario de ${yearbook.year} llega hasta ${yearbook.years.at(-1)}`;
  if (yearbook.years[0] !== FIRST_YEAR) return `el anuario empieza en ${yearbook.years[0]}`;
  return null;
}

export const serialize = (data) => JSON.stringify(data) + "\n";
