// Descarga del INE la población del padrón de todos los municipios, año a año desde 1996,
// con los hombres y mujeres del último, y la escribe en public/data (OD-80): el resumen (padron.json), el índice del buscador
// (padron/municipios.json) y un fichero por provincia (padron/28.json).
// Primero mira la fecha de la tabla: si es la ya publicada, no descarga nada (son unos 37 MB).
// Uso: npm run padron   (Node 22, sin dependencias); npm run padron -- --forzar la descarga igual.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import {
  MEN,
  PROVINCE_CODES,
  TABLE,
  TOTAL,
  WOMEN,
  findProblem,
  modifiedDate,
  oddSexes,
  readPublished,
  readTable,
  revisions,
  searchIndex,
  serializeIndex,
  serializeProvince,
  serializeSummary,
  summary,
  withSexes,
} from "./padron.mjs";

const API = "https://servicios.ine.es/wstempus/js/ES";
/** Una de las tres series de cada municipio; con `last`, solo su último año. */
const getTable = ({ id }, last = false) => getJson(`DATOS_TABLA/${TABLE}?tv=18:${id}&tip=M${last ? "&nult=1" : ""}`, 300);
const DATA = new URL("../public/data/", import.meta.url);
const file = (name) => new URL(name, DATA);
const provinceFile = (code) => file(`padron/${code}.json`);

async function getJson(path, seconds) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(seconds * 1000) });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { refused: res.status < 500 });
      return await res.json();
    } catch (error) {
      // Si el INE rechaza la petición, no se insiste.
      if (error.refused || attempt >= 3) throw new Error(`INE: ${path}: ${error.message}`);
      await new Promise((resolve) => setTimeout(resolve, attempt * 10_000));
    }
  }
}

const readJson = async (url) => JSON.parse(await readFile(url, "utf8"));

const table = (await getJson("TABLAS_OPERACION/DPOP", 60)).find((t) => t.Id === TABLE);
if (!table) throw new Error(`El INE ya no tiene la tabla ${TABLE} del padrón.`);
const updated = modifiedDate(table.Ultima_Modificacion);

const before = await readJson(file("padron.json")).catch(() => null);
if (before?.updated === updated && !process.argv.includes("--forzar")) {
  console.log(`Sin cambios en el padrón: la tabla del INE sigue siendo la del ${updated}.`);
} else {
  // De una en una, para no cargar al INE.
  const total = await getTable(TOTAL);
  const men = await getTable(MEN, true);
  const data = withSexes(readTable(total), men, await getTable(WOMEN, true));
  // Si hay un resumen publicado, tienen que estar también sus 52 provincias: sin ellas no se puede comparar.
  const published = before && readPublished(await Promise.all(PROVINCE_CODES.map((code) => readJson(provinceFile(code)))));
  const problem = findProblem(data, published, new Date().toISOString());
  if (problem) throw new Error(`No se publica el padrón: ${problem}.`);
  if (published) {
    const { revised } = revisions(data, published);
    if (revised) console.log(`::warning::El INE ha revisado ${revised} valores ya publicados del padrón.`);
  }

  // La página lo dice en cada uno.
  const odd = oddSexes(data);
  if (odd.length) console.log(`::warning::En ${odd.length} municipios faltan los hombres y las mujeres, o no suman el total: ${odd.slice(0, 5).map(([, m]) => m.name).join(", ")}.`);

  const totals = summary(data);
  const last = data.years.at(-1);
  await mkdir(file("padron/"), { recursive: true });
  for (const code of PROVINCE_CODES) await writeFile(provinceFile(code), serializeProvince(code, data));
  await writeFile(file("padron/municipios.json"), serializeIndex(last, searchIndex(data)));
  // El resumen, el último: lleva la fecha que dice que todo lo demás está.
  await writeFile(file("padron.json"), serializeSummary(updated, totals));
  console.log(`Padrón a 1 de enero de ${last}: ${totals.spain.population.at(-1)} habitantes en ${totals.spain.municipalities} municipios.`);
}
