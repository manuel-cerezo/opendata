// Descarga de la API del Banco de España el Euríbor a un año y el tipo medio de las
// hipotecas (IRPH de entidades), mes a mes desde 1999, y los escribe en
// public/data/hipotecas.json con el mismo formato que indicadores.json (OD-51).
// Uso: npm run hipotecas   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { EURIBOR, MORTGAGE_RATE } from "../src/constants/ineIndicators.ts";
import { findProblem, toPoints } from "./hipotecas.mjs";
import { serialize } from "./ine.mjs";

const API = "https://app.bde.es/bierest/resources/srdatosapp/listaSeries";
const OUTPUT = new URL("../public/data/hipotecas.json", import.meta.url);
const CODES = [EURIBOR, MORTGAGE_RATE];

const res = await fetch(`${API}?idioma=es&series=${CODES.join(",")}&rango=MAX`, {
  signal: AbortSignal.timeout(60_000),
});
if (!res.ok) throw new Error(`Banco de España: HTTP ${res.status} ${await res.text().catch(() => "")}`);
const raw = await res.json();

const series = {};
for (const code of CODES) {
  const found = raw.find?.((s) => s.serie === code);
  if (!found) throw new Error(`El Banco de España no trae la serie ${code}.`);
  series[code] = toPoints(found);
}

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(series, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publican el Euríbor ni las hipotecas: ${problem}.`);

const text = serialize(series);
if (text === previousText) {
  console.log("Sin cambios en el Euríbor ni en las hipotecas.");
} else {
  await writeFile(OUTPUT, text);
  for (const [code, points] of Object.entries(series)) console.log(code, ...points.at(-1));
}
