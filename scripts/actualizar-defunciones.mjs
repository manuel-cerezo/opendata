// Descarga del INE las defunciones de cada semana en España y en cada comunidad (EDeS,
// tabla 35177) y las escribe en public/data/defunciones.json (OD-54).
// Uso: npm run defunciones   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { parseWeek } from "../src/constants/deaths.ts";
import { OPERATION, SERIES, buildDeaths, findProblem, serialize, tableDate } from "./defunciones.mjs";

const API = "https://servicios.ine.es/wstempus/js/ES";
const OUTPUT = new URL("../public/data/defunciones.json", import.meta.url);

async function getJson(path) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (error) {
      if (attempt >= 3) throw new Error(`INE: ${path}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 5_000));
    }
  }
}

const updated = tableDate(await getJson(`TABLAS_OPERACION/${OPERATION}`));
// Con margen: buildDeaths se queda solo con los años que hacen falta. De una en una y no la
// tabla entera, que son varios MB (con los acumulados) y el INE corta la descarga.
const from = Number(updated.slice(0, 4)) - 9;
const raws = [];
for (const { cod } of SERIES) raws.push(await getJson(`DATOS_SERIE/${cod}?date=${from}0101:`));

const data = buildDeaths(raws, updated);
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(data, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publican las defunciones semanales: ${problem}.`);

const text = serialize(data);
const last = data.weeks.at(-1);
if (text === previousText) {
  console.log(`Sin cambios en las defunciones semanales (hasta ${last}).`);
} else {
  await writeFile(OUTPUT, text);
  console.log(
    `Defunciones semanales de ${data.weeks[0]} a ${last} (semana ${parseWeek(last).week}): ` +
      `${data.spain.at(-1)} en España. Tabla del INE del ${updated}, ${Buffer.byteLength(text)} bytes.`,
  );
}
