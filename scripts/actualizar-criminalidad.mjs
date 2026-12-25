// Descarga del Portal Estadístico de Criminalidad (Ministerio del Interior) los delitos conocidos en cada
// provincia y del INE su población, y los escribe en public/data/criminalidad.json (OD-62).
// Uso: npm run criminalidad   (Node 22, sin dependencias)
//      npm run criminalidad -- --rehacer   vuelve a pedirlo todo aunque no haya un balance nuevo
import { readFile, writeFile } from "node:fs/promises";
import { CRIME_START } from "../src/constants/crime.ts";
import { buildCrime, findBalances, findProblem, findTable, readPopulation, readTable, serialize } from "./criminalidad.mjs";

const SITE = "https://estadisticasdecriminalidad.ses.mir.es";
// Solo la población total, de los dos sexos y de todas las edades: la tabla entera no se puede pedir.
const POPULATION = `https://servicios.ine.es/wstempus/js/ES/DATOS_TABLA/56945?tv=356:15668&tv=18:451&date=${CRIME_START}0101:&tip=AM`;
const OUTPUT = new URL("../public/data/criminalidad.json", import.meta.url);
/** Publican cada balance entre uno y cuatro meses después de acabar el trimestre. */
const OLD_DAYS = 230;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(url, read) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(90_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await read(res);
    } catch (error) {
      if (attempt >= 3) throw new Error(`${url}: ${error.message}`);
      await wait(attempt * 5_000);
    }
  }
}
// La cabecera dice que los CSV van en ISO-8859-15, pero van en UTF-8. `text()` no le hace caso y acierta.
const getText = (url) => get(url, (res) => res.text());

const getTable = async (year, quarter) =>
  findTable(await getText(`${SITE}/sec/dynPx/inebase/index.htm?type=pcaxis&path=/DatosBalanceAnt/${year}${quarter}/&file=pcaxis`), year);

const [{ year, quarter }] = findBalances(await getText(`${SITE}/publico/portalestadistico/balances.html`));
const last = await getTable(year, quarter);

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const published = previousText && JSON.parse(previousText);
const same = published && published.year === year && published.quarter === quarter && published.updated === last.updated;

if (same && !process.argv.includes("--rehacer")) {
  console.log(`Sin cambios: el último balance es el del trimestre ${quarter} de ${year}, del ${last.updated}.`);
} else {
  // La tabla de cada año trae también el anterior, ya revisado: con las de 2017 en adelante están todos.
  const tables = {};
  for (let y = CRIME_START + 1; y <= year; y++) {
    await wait(1_000);
    const { path } = y === year ? last : await getTable(y, quarter);
    await wait(1_000);
    tables[y] = readTable(await getText(`${SITE}/sec/${path}`), quarter);
  }
  const population = readPopulation(await get(POPULATION, (res) => res.json()));
  const data = buildCrime({ year, quarter, updated: last.updated, tables, population });
  const problem = findProblem(data, published);
  if (problem) throw new Error(`No se publican los delitos conocidos: ${problem}.`);

  const text = serialize(data);
  if (text === previousText) console.log("Sin cambios en los delitos conocidos.");
  else {
    await writeFile(OUTPUT, text);
    console.log(
      `Delitos conocidos de enero al ${data.until}: ${data.spain.total.at(-1)} en España, frente a ${data.spain.total.at(-2)} un año antes. ` +
        `Tabla del ${data.updated}, ${Buffer.byteLength(text)} bytes.`,
    );
  }
}

const days = (Date.now() - Date.UTC(year, quarter * 3, 0)) / 86_400_000;
if (days > OLD_DAYS) console.log(`::warning::El último balance de criminalidad es el del trimestre ${quarter} de ${year}.`);
