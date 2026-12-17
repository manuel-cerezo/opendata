// Lectura y validación de las presas del Consejo Insular de Aguas de Gran Canaria. Sin red ni escrituras.
import { unzipSync, strFromU8 } from "fflate";
import { XMLParser, XMLValidator } from "fast-xml-parser";

export const PAGE = "https://www.aguasgrancanaria.com/presas/volumenes.php";
export const LEGAL = "https://www.aguasgrancanaria.com/el_consejo/avisos.php";
export const SOURCE = "Consejo Insular de Aguas de Gran Canaria";

/** The seven dams of the Consejo, in the order of its sheet, by the label of column B. */
export const DAMS = [
  ["CHIRA", "Chira"],
  ["AYAGAURES", "Ayagaures"],
  ["GAMBUESA", "Gambuesa"],
  ["EL MULATO", "El Mulato"],
  ["CANDELARIA", "Candelaria"],
  ["FATAGA", "Fataga"],
  ["VAQUERO", "Vaquero"],
];
/** Of the Comunidad de Aguas La Lumbre, apart in the sheet and here. */
const SORIA = "SORIA";

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const normal = (s) => String(s ?? "").normalize("NFD").replace(/\p{Diacritic}/gu, "").replace(/\s+/g, " ").trim().toLowerCase();

/** The newest yearly workbook linked from the page («/pdfs/Presas/Volumenes/2026.xlsx»). */
export function discoverWorkbook(html) {
  const years = [...html.matchAll(/href=['"]?(\/pdfs\/Presas\/Volumenes\/(\d{4})\.xlsx)/gi)].map((m) => ({ year: Number(m[2]), path: m[1] }));
  if (!years.length) throw new Error("No hay ningún Excel de volúmenes en la página del Consejo");
  const newest = years.sort((a, b) => b.year - a.year)[0];
  return { year: newest.year, url: new URL(newest.path, PAGE).href };
}

const asArray = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);
const text = (node) => {
  if (node === undefined || node === null) return "";
  if (typeof node !== "object") return String(node);
  return String(node["#text"] ?? "");
};

/** The cells of each sheet of an .xlsx, by name: { "2026": { B9: "CHIRA", D9: 32, … } }. */
export function readWorkbook(bytes) {
  const wanted = (name) => name === "xl/workbook.xml" || name === "xl/_rels/workbook.xml.rels" || name === "xl/sharedStrings.xml" || /^xl\/worksheets\/sheet\d+\.xml$/.test(name);
  const zip = unzipSync(bytes, { filter: (file) => wanted(file.name) && file.originalSize < 5_000_000 });
  const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", parseTagValue: false, trimValues: false });
  const xml = (name) => {
    if (!zip[name]) throw new Error(`Excel sin ${name}`);
    const source = strFromU8(zip[name]);
    if (XMLValidator.validate(source) !== true) throw new Error(`XML inválido en ${name}`);
    return parser.parse(source);
  };
  const strings = zip["xl/sharedStrings.xml"]
    ? asArray(xml("xl/sharedStrings.xml").sst?.si).map((si) => (si.t !== undefined ? text(si.t) : asArray(si.r).map((r) => text(r.t)).join("")))
    : [];
  const rels = Object.fromEntries(asArray(xml("xl/_rels/workbook.xml.rels").Relationships?.Relationship).map((r) => [r["@_Id"], r["@_Target"]]));
  const sheets = {};
  for (const sheet of asArray(xml("xl/workbook.xml").workbook?.sheets?.sheet)) {
    const target = rels[sheet["@_r:id"]];
    if (!target) continue;
    const cells = {};
    for (const row of asArray(xml(`xl/${target.replace(/^\/?xl\//, "")}`).worksheet?.sheetData?.row)) {
      for (const c of asArray(row.c)) {
        const raw = c.v === undefined ? (c.is ? text(c.is.t) : undefined) : text(c.v);
        if (raw === undefined || raw === "") continue;
        const type = c["@_t"];
        cells[c["@_r"]] = type === "s" ? strings[Number(raw)] : type === "str" || type === "inlineStr" ? raw : type === "b" ? raw === "1" : Number(raw);
      }
    }
    sheets[sheet["@_name"]] = cells;
  }
  return sheets;
}

/** 32 → 32; «25,32» → 25.32; «0%», « », «Columna1» → null. */
export function number(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const m = String(value ?? "").trim().match(/^-?\d+(?:[.,]\d+)?$/);
  return m ? Number(m[0].replace(",", ".")) : null;
}

const columns = (cells) => [...new Set(Object.keys(cells).map((ref) => ref.match(/^[A-Z]+/)[0]))];
const rows = (cells) => [...new Set(Object.keys(cells).map((ref) => Number(ref.match(/\d+$/)[0])))].sort((a, b) => a - b);

/** Every dam of a sheet, with its capacity and its volume at the end of each month. */
export function readSheet(cells, year) {
  // The columns of the months, from the first header row («ENERO»… «DICIEMBRE»).
  const byMonth = {};
  for (const r of rows(cells)) {
    for (const col of columns(cells)) {
      const index = MONTHS.indexOf(normal(cells[`${col}${r}`]));
      if (index >= 0 && !(index in byMonth)) byMonth[index] = col;
    }
    if (Object.keys(byMonth).length === 12) break;
  }
  if (Object.keys(byMonth).length !== 12) throw new Error(`La hoja ${year} no tiene los doce meses`);
  const dams = {};
  const all = rows(cells);
  for (const r of all) {
    const label = normal(cells[`B${r}`]).toUpperCase();
    const known = DAMS.find(([source]) => source === label)?.[1] ?? (label === SORIA ? "Soria" : null);
    if (!known) continue;
    if (dams[known]) throw new Error(`${known} aparece dos veces en la hoja ${year}`);
    // Its rows: «ALTURA (m)», «Volumen (m3)», the change and the percentage.
    const next = all.filter((n) => n >= r && n < r + 4);
    const heightRow = next.find((n) => normal(cells[`C${n}`]).startsWith("altura"));
    const volumeRow = next.find((n) => normal(cells[`C${n}`]).startsWith("volumen"));
    if (!volumeRow) throw new Error(`Falta el volumen de ${known} en la hoja ${year}`);
    dams[known] = {
      capacity: number(cells[`D${volumeRow}`]),
      maxHeight: heightRow ? number(cells[`D${heightRow}`]) : null,
      months: MONTHS.map((_, i) => ({
        month: `${year}-${String(i + 1).padStart(2, "0")}`,
        volume: number(cells[`${byMonth[i]}${volumeRow}`]),
        height: heightRow ? number(cells[`${byMonth[i]}${heightRow}`]) : null,
      })),
    };
  }
  return dams;
}

/** A month is read when all seven dams have a volume, and not all of them zero (the formulas of an empty month). */
const filled = (dams, i) => {
  const volumes = DAMS.map(([, name]) => dams[name]?.months[i].volume);
  return volumes.every((v) => typeof v === "number") && volumes.some((v) => v > 0);
};
const total = (dams, i, key) => DAMS.reduce((sum, [, name]) => sum + (key === "capacity" ? dams[name].capacity : dams[name].months[i].volume), 0);
const round1 = (v) => Math.round(v * 10) / 10;

export function buildSnapshot(workbook, { year, url }) {
  const sheets = Object.keys(workbook).filter((name) => /^\d{4}$/.test(name) && Number(name) <= year).sort();
  const read = Object.fromEntries(sheets.map((name) => [name, readSheet(workbook[name], name)]));
  // A new workbook can start the year empty: then the last month is in the sheet of the year before.
  const months = [];
  for (const name of sheets) {
    const dams = read[name];
    if (DAMS.some(([, n]) => !dams[n])) continue;
    for (let i = 0; i < 12; i++) {
      if (!filled(dams, i)) continue;
      const volume = total(dams, i, "volume");
      const capacity = total(dams, i, "capacity");
      months.push({ month: dams.Chira.months[i].month, volume, percent: round1((volume / capacity) * 100) });
    }
  }
  const last = months.at(-1);
  if (!last) throw new Error("El Excel no tiene ningún mes completo");
  const [lastYear, lastMonth] = last.month.split("-");
  const dams = read[lastYear];
  const i = Number(lastMonth) - 1;
  const reservoirs = DAMS.map(([, name]) => ({
    name,
    capacity: dams[name].capacity,
    volume: dams[name].months[i].volume,
    height: dams[name].months[i].height,
    maxHeight: dams[name].maxHeight,
  }));
  // Soria: what the sheet says, kept apart and out of the percentage.
  const soriaMonths = sheets.flatMap((name) => (read[name].Soria ? read[name].Soria.months.map((m) => ({ ...m, capacity: read[name].Soria.capacity })) : []))
    .filter((m) => m.month <= last.month && typeof m.volume === "number");
  const soriaNow = soriaMonths.find((m) => m.month === last.month);
  let zeroSince = null;
  for (let k = soriaMonths.length - 1; k >= 0 && soriaMonths[k].volume === 0; k--) zeroSince = soriaMonths[k].month;
  return {
    source: SOURCE,
    url: PAGE,
    file: url,
    legalUrl: LEGAL,
    month: last.month,
    reservoirs,
    soria: soriaNow ? { capacity: soriaNow.capacity, volume: soriaNow.volume, zeroSince, firstMonth: soriaMonths[0].month } : null,
    months,
  };
}

/** Why the reading can't be published, or null. */
export function findProblem(snapshot, previous, now = new Date()) {
  const month = snapshot.month ?? "";
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || month > now.toISOString().slice(0, 7)) return "mes inválido o futuro";
  if (previous && month < previous.month) return "el mes es anterior al ya publicado";
  const names = snapshot.reservoirs.map((r) => r.name);
  if (names.length !== DAMS.length || DAMS.some(([, n]) => !names.includes(n))) return "faltan presas o están duplicadas";
  for (const r of snapshot.reservoirs) {
    const { capacity, volume } = r;
    if (![capacity, volume].every((v) => typeof v === "number" && Number.isFinite(v))) return `faltan cifras de ${r.name}`;
    // The smallest, Vaquero, holds 0.27 hm³; Chira, the largest, 5.6 hm³.
    if (capacity < 100_000 || capacity > 10_000_000) return `capacidad inverosímil en ${r.name}`;
    if (volume < 0 || volume > capacity * 1.02) return `volumen fuera de rango en ${r.name}`;
    const before = previous?.reservoirs.find((p) => p.name === r.name);
    if (before && Math.abs(before.capacity - capacity) > capacity * 0.005) return `ha cambiado la capacidad de ${r.name}`;
    // A storm can fill a dam in a month, but it can't empty itself so fast.
    if (before && previous.month < month && (before.volume - volume) / capacity > 0.5) return `bajada inverosímil en ${r.name}`;
  }
  const last = snapshot.months.at(-1);
  const sum = snapshot.reservoirs.reduce((s, r) => s + r.volume, 0);
  if (!last || last.month !== month || last.volume !== sum) return "la serie mensual no cuadra con las presas";
  if (snapshot.months.some((m, k) => k > 0 && m.month <= snapshot.months[k - 1].month)) return "meses desordenados o repetidos";
  if (previous && snapshot.months.length < previous.months.length - 12) return "la serie ha perdido más de un año";
  if (snapshot.soria && (typeof snapshot.soria.volume !== "number" || snapshot.soria.volume < 0 || snapshot.soria.volume > snapshot.soria.capacity * 2.5)) {
    return "cifras de Soria fuera de rango";
  }
  return null;
}

export const serialize = (snapshot) => JSON.stringify(snapshot, null, 2) + "\n";
