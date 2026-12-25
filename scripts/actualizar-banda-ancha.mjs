// Descarga del catálogo de datos abiertos de la CNMC las líneas de banda ancha fija (España, mes a mes, y
// provincias, año a año) y las escribe en public/data/banda-ancha.json (OD-66).
// Uso: npm run banda-ancha   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { addMonths } from "../src/constants/broadband.ts";
import { buildBroadband, findCsv, findProblem, parseRows, revisedMonths, serialize } from "./banda-ancha.mjs";

const API = "https://catalogodatos.cnmc.es/api/3/action/package_show";
const MONTHLY = "8d81269f-6806-4f94-9b6f-9e4bb9f077b4";
const PROVINCIAL = "715fbd52-d748-479e-b417-47b7660f6e33";
const OUTPUT = new URL("../public/data/banda-ancha.json", import.meta.url);

async function get(url, read) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(90_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await read(res);
    } catch (error) {
      if (attempt >= 3) throw new Error(`CNMC, ${url}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 5_000));
    }
  }
}

/** Las filas de un conjunto, cuyo fichero cambia de dirección en cada publicación, y su fecha. */
async function getDataset(id) {
  const { url, updated } = findCsv(await get(`${API}?id=${id}`, (res) => res.json()));
  return { updated, rows: parseRows(await get(url, (res) => res.text())) };
}

const monthly = await getDataset(MONTHLY);
const provincial = await getDataset(PROVINCIAL);
const data = buildBroadband(monthly.rows, provincial.rows, { months: monthly.updated, provinces: provincial.updated });

const today = new Date().toISOString().slice(0, 10);
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const published = previousText && JSON.parse(previousText);
const problem = findProblem(data, published, today);
if (problem) throw new Error(`No se publican las líneas de banda ancha: ${problem}.`);

const last = data.months.at(-1);
if (published) {
  const revised = revisedMonths(data, published);
  if (revised.length) console.log(`Meses corregidos por la CNMC: ${revised.join(", ")}.`);
}
// La CNMC publica cada mes unos dos meses después.
if (addMonths(last, 5) <= today.slice(0, 7)) console.log(`::warning::La CNMC no da líneas de banda ancha desde ${last}.`);
const text = serialize(data);
if (text === previousText) {
  console.log(`Sin cambios en las líneas de banda ancha (${last}).`);
} else {
  await writeFile(OUTPUT, text);
  console.log(`Líneas de banda ancha hasta ${last} y provincias de ${data.year}. ${Buffer.byteLength(text)} bytes.`);
}
