// Descarga las series del INE y escribe public/data/indicadores.json: la API del
// INE no permite leerla desde el navegador (no envía cabeceras CORS).
// Uso: npm run indicadores   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { INE_INDICATORS } from "../src/constants/ineIndicators.ts";
import { findProblem, serialize, toPoints } from "./ine.mjs";

const API = "https://servicios.ine.es/wstempus/js/ES/DATOS_SERIE";
const OUTPUT = new URL("../public/data/indicadores.json", import.meta.url);

const series = {};
for (const { nult, series: refs } of INE_INDICATORS) {
  for (const { cod } of refs) {
    const res = await fetch(`${API}/${cod}?nult=${nult}`, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`${cod}: HTTP ${res.status}`);
    series[cod] = toPoints(await res.json());
  }
}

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
