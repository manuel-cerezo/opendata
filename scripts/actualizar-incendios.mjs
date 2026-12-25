// Descarga de EFFIS (Copernicus, Comisión Europea) la superficie quemada en España cada semana y la
// escribe en public/data/incendios.json (OD-58).
// Uso: npm run incendios   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { FIRST_YEAR, YEAR_WEEKS } from "../src/constants/wildfires.ts";
import { buildWildfires, closedWeeks, findProblem, meanUntil, readTotals, readWeeks, serialize, staleYears } from "./incendios.mjs";

// La que usa su portal de estadísticas. No tiene documentación propia.
const API = "https://api2.effis.emergency.copernicus.eu/statistics/v2/effis";
const OUTPUT = new URL("../public/data/incendios.json", import.meta.url);
const OLD_DAYS = 21;

const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
const thisYear = Number(today.slice(0, 4));
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(path) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(`${API}/${path}`, { signal: AbortSignal.timeout(60_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (error) {
      if (attempt >= 3) throw new Error(`EFFIS, ${path}: ${error.message}`);
      await wait(attempt * 5_000);
    }
  }
}
const getWeekly = (year) => get(`weekly?country=ESP&year=${year}`);

const totals = readTotals(await get("estimatesbycountry?country=ESP"));
let year = thisYear;
let raw = await getWeekly(year);
let weeks = closedWeeks(readWeeks(raw, year), year, today);
if (!weeks.length) {
  // En los primeros días de enero aún no hay ninguna semana del año nuevo: se queda el anterior.
  year = thisYear - 1;
  raw = await getWeekly(year);
  weeks = closedWeeks(readWeeks(raw, year), year, today);
}

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const published = previousText && JSON.parse(previousText);

// Los años cerrados casi nunca cambian: solo se piden los que faltan o cuyo total ya no es el mismo.
const history = {};
async function refresh(years) {
  for (const y of years) {
    await wait(1_000);
    history[y] = { total: totals[y], weeks: readWeeks(await getWeekly(y), y) };
  }
}
const stale = staleYears(published?.history, totals, year);
for (let y = year - 1; published?.history[y]; y--) if (!stale.includes(y)) history[y] = published.history[y];
await refresh(stale);

// La media de la fuente es la de todos los años anteriores a hoy. Si no es la nuestra, algún año ha
// cambiado por dentro sin cambiar de total, y se piden todos.
const sourceMean = raw.banfcumulative[weeks.length - 1].area_ha_avg;
const agrees = () => year !== thisYear || Math.abs(meanUntil(history, weeks.length) - sourceMean) < 1;
if (!agrees() && stale.length < year - FIRST_YEAR) await refresh(Object.keys(history));
if (!agrees()) {
  console.log(`::warning::La media de EFFIS es ${sourceMean} ha y la nuestra, ${meanUntil(history, weeks.length)}.`);
}

const data = buildWildfires({ year, weeks, history });
const problem = findProblem(data, published);
if (problem) throw new Error(`No se publica la superficie quemada: ${problem}.`);

if (weeks.length < YEAR_WEEKS && Date.parse(today) - Date.parse(data.until) > OLD_DAYS * 86_400_000) {
  console.log(`::warning::EFFIS no da datos desde el ${data.until}.`);
}
const text = serialize(data);
if (text === previousText) {
  console.log(`Sin cambios en la superficie quemada (hasta el ${data.until}).`);
} else {
  await writeFile(OUTPUT, text);
  const total = weeks.reduce((a, b) => a + b, 0);
  console.log(`Superficie quemada en ${year} hasta el ${data.until}: ${total} ha. Años pedidos: ${stale.join(", ") || "ninguno"}. ${Buffer.byteLength(text)} bytes.`);
}
