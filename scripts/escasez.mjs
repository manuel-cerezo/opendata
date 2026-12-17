// Lógica pura de la escasez de agua (sin red), para poder probarla.
//
// El Observatorio Nacional de la Sequía (MITECO) publica cada mes un informe de
// sequía y escasez en PDF. Su anexo 3 trae, por demarcación, una tabla con el
// índice de escasez de cada unidad territorial de escasez (UTE) en los últimos
// doce meses. El escenario de cada mes (normalidad, prealerta, alerta o
// emergencia) no va escrito: es el color de la celda. Por eso se leen los textos
// y los rectángulos de color del PDF (scripts/pdf.mjs) y se cruzan aquí.
//
// El escenario no sale solo del índice: los planes de sequía tienen reglas para
// entrar y salir de cada uno (una UTE puede seguir en emergencia con un índice de
// alerta). Se toma el color tal cual, y si alguno no se reconoce no se publica.

export const SCENARIOS = ["normalidad", "prealerta", "alerta", "emergencia"];

export const PAGE_URL =
  "https://www.miteco.gob.es/es/agua/temas/observatorio-nacional-de-la-sequia/informes-mapas-seguimiento.html";

/** Demarcaciones del informe, por su código. Las de la península, de noroeste a este, y luego Ceuta y Melilla. */
export const DISTRICTS = {
  ES010: "Miño-Sil",
  ES017: "Cantábrico Oriental",
  ES018: "Cantábrico Occidental",
  ES020: "Duero",
  ES030: "Tajo",
  ES040: "Guadiana",
  ES050: "Guadalquivir",
  ES070: "Segura",
  ES080: "Júcar",
  ES091: "Ebro",
  ES150: "Ceuta",
  ES160: "Melilla",
};

/**
 * Por debajo de tantas UTE, la tabla se ha leído mal. En octubre de 2026 eran
 * 129 en las demarcaciones del anexo (las cuencas que gestiona el Estado, Ceuta y
 * Melilla); el total del informe, unas 200, suma también las de las comunidades.
 */
const MIN_UNITS = 110;

const MONTHS = ["ENE", "FEB", "MAR", "ABR", "MAY", "JUN", "JUL", "AGO", "SEP", "OCT", "NOV", "DIC"];
const MONTH_NAMES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

const clean = (text) => (text ?? "").trim().replace(/\s+/g, " ");

/** "SEPT" -> 8 (septiembre); otra cosa, -1. */
export const monthIndex = (label) => MONTHS.indexOf(clean(label).toUpperCase().slice(0, 3));

/** "2026-10" -> "2026-09". */
export function previousMonth(month, count = 1) {
  const [year, m] = month.split("-").map(Number);
  const index = year * 12 + (m - 1) - count;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** "#ffb74d" -> [tono 0–360, saturación 0–1, luminosidad 0–1]. */
export function hsl(color) {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color ?? "");
  if (!match) return null;
  const [r, g, b] = match.slice(1).map((h) => parseInt(h, 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const light = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return [0, 0, light];
  const sat = delta / (1 - Math.abs(2 * light - 1));
  let hue;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  return [(hue * 60 + 360) % 360, sat, light];
}

/**
 * Escenario de una celda por su color: verde, amarillo, naranja o rojo. El
 * informe usa más de un tono de cada uno (#00c853 y #00b050 para el verde, por
 * ejemplo), así que se mira el tono y no el color exacto. Blanco, gris o un color
 * que no está claro -> null.
 */
export function scenarioOfColor(color) {
  const value = hsl(color);
  if (!value) return null;
  const [hue, sat, light] = value;
  if (sat < 0.5 || light < 0.25 || light > 0.85) return null;
  if (hue >= 345 || hue < 15) return "emergencia";
  if (hue >= 25 && hue < 47) return "alerta";
  if (hue >= 50 && hue < 70) return "prealerta";
  if (hue >= 90 && hue < 170) return "normalidad";
  return null;
}

const center = (box) => [(box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2];
const area = (box) => (box.x1 - box.x0) * (box.y1 - box.y0);
const inside = (box, [x, y]) => box.x0 <= x && x <= box.x1 && box.y0 <= y && y <= box.y1;
/** Mismo renglón: el centro de uno cae a la altura del otro. */
const sameLine = (a, b) => Math.abs(center(a)[1] - center(b)[1]) < 3;

const CODE = /^ES\d{3}_[0-9A-Z]+$/;
const NUMBER = /^\d[.,]\d{2,3}$/;
const DATE = /a (\d{2})\/(\d{2})\/(\d{4})/;

/** Cabeceras de las tablas de una página: "COD UTE NOV DIC …" o "COD UTS …". */
function headers(page) {
  return page.texts
    .filter((t) => t.str === "COD")
    .map((cod) => {
      const line = page.texts.filter((t) => t !== cod && sameLine(t, cod) && t.x0 > cod.x0);
      const kind = line.find((t) => t.str === "UTE" || t.str === "UTS");
      const months = line
        .filter((t) => monthIndex(t.str) >= 0)
        .sort((a, b) => a.x0 - b.x0)
        .map((t) => ({ label: t.str, index: monthIndex(t.str), x: center(t)[0] }));
      return kind && months.length >= 2 ? { kind: kind.str, y: center(cod)[1], months } : null;
    })
    .filter(Boolean);
}

/** Celdas de color que contienen el texto: la más pequeña da el color; todas juntas, la altura de la fila. */
function cellOf(page, text) {
  const point = center(text);
  const cells = page.rects.filter((rect) => inside(rect, point) && scenarioOfColor(rect.color));
  if (!cells.length) return null;
  const smallest = cells.reduce((a, b) => (area(b) < area(a) ? b : a));
  return { color: smallest.color, y0: Math.min(...cells.map((c) => c.y0)), y1: Math.max(...cells.map((c) => c.y1)) };
}

/** Nombre de la UTE: los textos de su columna dentro de su fila, que puede tener dos renglones. */
function unitName(page, code, firstColumn, row) {
  const parts = page.texts
    // Entre el código y la primera columna de meses: algunos nombres van centrados.
    .filter((t) => t.x0 > code.x1 && t.x1 <= firstColumn && !CODE.test(t.str))
    .filter((t) => {
      const y = center(t)[1];
      return row ? row.y0 <= y && y <= row.y1 : sameLine(t, code);
    })
    .sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0)
    .map((t) => clean(t.str));
  // "Aljucén-Lácara-" + "Alcazaba": el guion de final de renglón no lleva espacio.
  const name = parts.reduce((all, part) => (!all ? part : all.endsWith("-") ? all + part : `${all} ${part}`), "");
  // "Cuencas del Irati. Arga y Ega": en la tabla, algunas comas salen como puntos.
  return name.replace(/\. (?=\p{Lu})/gu, ", ");
}

/** Filas de las tablas de escasez de una página. */
function unitRows(page) {
  const tables = headers(page);
  const rows = [];
  for (const code of page.texts.filter((t) => CODE.test(t.str))) {
    const y = center(code)[1];
    // La tabla de la fila es la de la cabecera más cercana por encima.
    const header = tables.filter((h) => h.y < y).sort((a, b) => b.y - a.y)[0];
    if (header?.kind !== "UTE") continue;
    const { months } = header;
    const step = (months.at(-1).x - months[0].x) / (months.length - 1);
    const firstColumn = months[0].x - step / 2;
    const values = new Array(months.length).fill(null);
    const scenarios = new Array(months.length).fill(null);
    let row = null;
    for (const text of page.texts) {
      if (!NUMBER.test(text.str) || !sameLine(text, code) || text.x0 < firstColumn) continue;
      const x = center(text)[0];
      const column = months.findIndex((m) => Math.abs(m.x - x) < step / 2);
      if (column < 0) continue;
      values[column] = Number(text.str.replace(",", "."));
      const cell = cellOf(page, text);
      if (cell) {
        scenarios[column] = scenarioOfColor(cell.color);
        row ??= cell;
      }
    }
    rows.push({
      code: code.str,
      name: unitName(page, code, firstColumn, row),
      months: months.map((m) => m.index),
      values,
      scenarios,
    });
  }
  return rows;
}

/**
 * Lee las páginas del anexo 3 (scripts/pdf.mjs). Devuelve la fecha de la
 * situación ("2026-10-31") y las UTE de cada demarcación con sus doce meses.
 */
export function parseAnnex(pages) {
  const dates = new Set();
  const units = [];
  for (const page of pages) {
    for (const text of page.texts) {
      const date = DATE.exec(text.str);
      if (date && /sequ[ií]a y escasez/i.test(text.str)) dates.add(`${date[3]}-${date[2]}-${date[1]}`);
    }
    units.push(...unitRows(page));
  }
  if (dates.size !== 1) throw new Error(`El anexo debería tener una sola fecha y tiene ${dates.size}: ${[...dates].join(", ")}`);
  const [date] = dates;
  const last = date.slice(0, 7);
  const count = 12;
  const monthsOf = Array.from({ length: count }, (_, i) => previousMonth(last, count - 1 - i));

  const districts = new Map();
  for (const row of units) {
    // Las columnas tienen que acabar en el mes de la fecha, y van seguidas.
    const lastIndex = row.months.at(-1);
    if (lastIndex !== Number(last.slice(5)) - 1) {
      throw new Error(`La tabla de ${row.code} acaba en ${MONTHS[lastIndex]} y la fecha es ${date}`);
    }
    const pad = (list) => [...new Array(Math.max(0, count - list.length)).fill(null), ...list.slice(-count)];
    const code = row.code.slice(0, 5);
    if (!districts.has(code)) districts.set(code, []);
    districts.get(code).push({
      code: row.code,
      name: row.name,
      index: row.values.at(-1),
      scenario: row.scenarios.at(-1),
      history: pad(row.values),
      scenarios: pad(row.scenarios),
    });
  }

  return {
    date,
    months: monthsOf,
    districts: [...districts]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([code, list]) => ({ code, name: DISTRICTS[code] ?? null, units: list })),
  };
}

/** "2611-Anexo%203-Indicadores%20por%20DH.pdf" -> "2026-11": el mes del informe. */
export function reportMonth(url) {
  const match = /\/(\d{2})(\d{2})-[^/]*$/.exec(url ?? "");
  if (!match) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? `20${match[1]}-${match[2]}` : null;
}

/** Enlaces del informe y de su anexo 3 en la página del Observatorio. */
export function findLinks(html, base = PAGE_URL) {
  const links = [...html.matchAll(/href="([^"]+\.pdf)"/gi)].map((m) => new URL(m[1].replace(/&amp;/g, "&"), base).href);
  const decoded = (url) => decodeURIComponent(url);
  const annex = links.find((url) => /Anexo\s*3/i.test(decoded(url)));
  const report = links.find((url) => /Informe_SE_/i.test(decoded(url)));
  return { annex: annex ?? null, report: report ?? null };
}

/**
 * ¿Hay en la página un informe que aún no está publicado aquí? Lo hay si cambia
 * el enlace del anexo (informe nuevo) o su fecha de modificación (el mismo,
 * corregido). Así la acción no descarga el PDF ni instala nada si no hace falta.
 */
export function hasNewReport(previous, { annex, updated = null }) {
  if (!previous) return true;
  if (annex !== previous.source?.annex) return true;
  return updated !== null && updated !== previous.updated;
}

/** "Tue, 01 Dec 2026 08:16:31 GMT" -> "2026-12-01". */
export function modifiedDay(lastModified) {
  const date = lastModified ? new Date(lastModified) : null;
  return date && !Number.isNaN(date.getTime()) ? date.toISOString().slice(0, 10) : null;
}

/** Lo que se publica: la lectura del anexo con su fuente. */
export function buildScarcity(parsed, { annex, report, updated = null }) {
  const count = Object.fromEntries(SCENARIOS.map((s) => [s, 0]));
  for (const d of parsed.districts) for (const u of d.units) if (u.scenario) count[u.scenario]++;
  return {
    date: parsed.date,
    report: reportMonth(annex) ?? previousMonth(parsed.date.slice(0, 7), -1),
    updated,
    source: { page: PAGE_URL, report, annex },
    months: parsed.months,
    count,
    districts: parsed.districts.map(({ code, name, units }) => ({
      code,
      name,
      units: units.map((u) => ({
        code: u.code,
        name: u.name,
        index: u.index,
        scenario: u.scenario,
        history: u.history,
        scenarios: u.scenarios.map((s) => (s === null ? null : SCENARIOS.indexOf(s))),
      })),
    })),
  };
}

/** Motivo para no publicar, o null si está bien. */
export function findProblem(snapshot, previous = null) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(snapshot.date ?? "")) return "no tiene fecha";
  const districts = snapshot.districts ?? [];
  const missing = Object.keys(DISTRICTS).filter((code) => !districts.some((d) => d.code === code));
  if (missing.length) return `faltan las demarcaciones ${missing.join(", ")}`;
  const unknown = districts.filter((d) => !d.name);
  if (unknown.length) return `hay demarcaciones que no conocemos: ${unknown.map((d) => d.code).join(", ")}`;
  const units = districts.flatMap((d) => d.units);
  if (units.length < MIN_UNITS) return `solo hay ${units.length} UTE`;
  const codes = new Set(units.map((u) => u.code));
  if (codes.size !== units.length) return "hay UTE repetidas";
  for (const u of units) {
    if (!u.name) return `${u.code} no tiene nombre`;
    if (u.index === null || !(u.index >= 0 && u.index <= 1)) return `${u.code} tiene un índice raro: ${u.index}`;
    if (u.scenario === null || !SCENARIOS.includes(u.scenario)) return `no se reconoce el escenario de ${u.code}`;
  }
  // En los meses anteriores puede faltar algún dato, pero no muchos.
  const cells = units.flatMap((u) => u.scenarios);
  const blank = cells.filter((s) => s === null).length;
  if (blank > cells.length * 0.1) return `faltan ${blank} de los ${cells.length} escenarios de los meses anteriores`;
  if (previous) {
    if (snapshot.date < previous.date) return `es más antiguo (${snapshot.date}) que el publicado (${previous.date})`;
    const before = previous.districts.flatMap((d) => d.units).length;
    if (units.length < before * 0.9) return `hay ${units.length} UTE y antes había ${before}`;
  }
  return null;
}

/** "2026-10" -> "octubre de 2026". */
export function monthName(month) {
  const [year, m] = month.split("-").map(Number);
  return `${MONTH_NAMES[m - 1]} de ${year}`;
}

/** JSON con una UTE por línea: los cambios de cada mes se leen bien en el diff. */
export function serialize(snapshot) {
  const { districts, ...rest } = snapshot;
  const head = JSON.stringify(rest, null, 2).slice(0, -2);
  const body = districts
    .map((d) => {
      const units = d.units.map((u) => `        ${JSON.stringify(u)}`).join(",\n");
      return `    {\n      "code": ${JSON.stringify(d.code)},\n      "name": ${JSON.stringify(d.name)},\n      "units": [\n${units}\n      ]\n    }`;
    })
    .join(",\n");
  return `${head},\n  "districts": [\n${body}\n  ]\n}\n`;
}
