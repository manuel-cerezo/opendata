// Descarga los terremotos recientes del IGN (recurso web sin documentar; licencia
// CC BY 4.0, Orden FOM/2807/2015) y escribe public/data/terremotos.json, que usa el
// prerender y sirve de respaldo si el navegador no puede consultar al IGN.
// Uso: npm run terremotos (Node 22, sin dependencias). Si el IGN falla o trae datos
// incompletos, conserva el fichero anterior.
import { readFile, rename, writeFile } from "node:fs/promises";
import {
  EARTHQUAKE_WINDOWS,
  SOURCE_URL,
  findSnapshotProblem,
  parseIgnSource,
  serializeEarthquakeSnapshot,
} from "./terremotos.mjs";

const OUTPUT = new URL("../public/data/terremotos.json", import.meta.url);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function download() {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(SOURCE_URL, {
        headers: { Accept: "application/javascript, text/javascript, */*" },
        signal: AbortSignal.timeout(30_000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { text: await res.text(), lastModified: res.headers.get("last-modified") };
    } catch (error) {
      if (attempt === 3) throw error;
      await wait(3000 * attempt);
    }
  }
}

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const previous = previousText ? JSON.parse(previousText) : null;

async function main() {
  const { text, lastModified } = await download();
  const data = parseIgnSource(text, { lastModified, now: Date.now() });
  for (const days of EARTHQUAKE_WINDOWS) {
    if (!data.windows[days]) throw new Error(`falta la ventana de ${days} días`);
  }
  const total = EARTHQUAKE_WINDOWS.reduce((sum, days) => sum + data.windows[days].earthquakes.length, 0);
  if (!total) throw new Error("el IGN no devuelve ningún terremoto válido");
  const problem = findSnapshotProblem(data);
  if (problem) throw new Error(problem);

  const serialized = serializeEarthquakeSnapshot(data);
  if (serialized === previousText) {
    return console.log(`Sin cambios: ${data.windows[3].earthquakes.length} terremotos en 3 días, ${data.windows[10].earthquakes.length} en 10 y ${data.windows[30].earthquakes.length} en 30.`);
  }
  const temp = new URL("../public/data/terremotos.json.tmp", import.meta.url);
  await writeFile(temp, serialized);
  await rename(temp, OUTPUT);
  console.log(
    `Terremotos del IGN (${data.updated}${data.updatedFrom === "ign" ? "" : ", fecha de descarga"}): ` +
      `${data.windows[3].earthquakes.length} en 3 días, ${data.windows[10].earthquakes.length} en 10 y ${data.windows[30].earthquakes.length} en 30.`,
  );
}

try {
  await main();
} catch (error) {
  if (!previous) throw error;
  console.warn(`::warning::${error.message}. Se conserva el fichero anterior completo.`);
}
