// Descarga del INE las series de los indicadores y el paro por provincias, y los
// escribe en public/data: su API no se puede leer desde el navegador (sin CORS).
// Uso: npm run indicadores   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { INE_INDICATORS } from "../src/constants/ineIndicators.ts";
import { PROVINCES, SPAIN_UNEMPLOYMENT } from "../src/constants/provinces.ts";
import { findProblem, serialize, toPoints, unemploymentMap } from "./ine.mjs";

const API = "https://servicios.ine.es/wstempus/js/ES";
const OUTPUT = new URL("../public/data/indicadores.json", import.meta.url);
const OUTPUT_PROVINCES = new URL("../public/data/paro-provincias.json", import.meta.url);

async function getJson(path) {
  const res = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

const series = {};
for (const { nult, series: refs } of INE_INDICATORS) {
  for (const { cod } of refs) {
    series[cod] = toPoints(await getJson(`DATOS_SERIE/${cod}?nult=${nult}`));
  }
}

const unemployment = unemploymentMap(
  await getJson("DATOS_TABLA/65349?nult=1"),
  PROVINCES,
  SPAIN_UNEMPLOYMENT,
);

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(series, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publican los indicadores: ${problem}.`);

const text = serialize(series);
if (text === previousText) {
  console.log("Sin cambios en los indicadores.");
} else {
  await writeFile(OUTPUT, text);
  for (const [cod, points] of Object.entries(series)) console.log(cod, ...points.at(-1));
}
await writeFile(OUTPUT_PROVINCES, `${JSON.stringify(unemployment, null, 1)}\n`);
