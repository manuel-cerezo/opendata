// Descarga del Ministerio de Vivienda y Agenda Urbana el valor tasado medio de la vivienda
// libre, en euros por m², de España y de cada provincia, trimestre a trimestre desde 1995,
// y lo escribe en public/data/vivienda.json (OD-65).
// Uso: npm run vivienda   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { CSV_URL, SOURCE, findProblem, readCsv, revisions, sameValues, serialize } from "./vivienda.mjs";

const OUTPUT = new URL("../public/data/vivienda.json", import.meta.url);
const HEADERS = { "User-Agent": "Mozilla/5.0 (compatible; opendata)" };

async function download() {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(CSV_URL, { headers: HEADERS, signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { text: await res.text(), modified: res.headers.get("last-modified") };
    } catch (error) {
      if (attempt >= 3) throw new Error(`Ministerio de Vivienda: ${CSV_URL}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 5_000));
    }
  }
}

const today = new Date().toISOString().slice(0, 10);
const { text: csv, modified } = await download();
// La fecha del fichero del Ministerio, que sus condiciones piden citar.
const updated = modified ? new Date(modified).toISOString().slice(0, 10) : today;
const data = { updated, source: SOURCE, ...readCsv(csv) };

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const published = previousText && JSON.parse(previousText);
const problem = findProblem(data, published, today);
if (problem) throw new Error(`No se publica el valor de la vivienda: ${problem}.`);

const last = data.quarters.at(-1);
if (published && sameValues(data, published)) {
  console.log(`Sin cambios en el valor de la vivienda (hasta ${last}).`);
} else {
  if (published) {
    const { revised } = revisions(data, published);
    if (revised) console.log(`::warning::El Ministerio ha revisado ${revised} valores ya publicados.`);
  }
  await writeFile(OUTPUT, serialize(data));
  console.log(`Valor tasado de la vivienda libre en ${last}: ${data.spain.at(-1)} €/m² en España.`);
}
