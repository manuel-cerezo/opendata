// Descarga de Red Eléctrica (REData) la electricidad que producen las centrales
// hidráulicas y escribe public/data/hidraulica.json. Uso: npm run hidraulica
// (Node 22, sin dependencias). Sus condiciones piden citar la fuente y la fecha.
import { readFile, writeFile } from "node:fs/promises";
import { buildHydro, chunks, findProblem, neededRange, parseDays, serialize } from "./hidraulica.mjs";

const API = "https://apidatos.ree.es/es/datos/generacion/estructura-generacion";
const OUTPUT = new URL("../public/data/hidraulica.json", import.meta.url);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getDays(start, end) {
  const url = `${API}?start_date=${start}T00:00&end_date=${end}T23:59&time_trunc=day`;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(60_000) });
      const body = await res.json();
      if (!res.ok || body.errors) throw new Error(body.errors?.[0]?.description ?? `HTTP ${res.status}`);
      return parseDays(body);
    } catch (error) {
      if (attempt === 3) throw new Error(`REData ${start}–${end}: ${error.message}`);
      await wait(5000 * attempt);
    }
  }
}

// La fecha de hoy en España: los días de REData van en hora peninsular.
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
const { from, to } = neededRange(today);

const days = new Map();
let updated = null;
for (const { start, end } of chunks(from, to)) {
  const part = await getDays(start, end);
  for (const [date, day] of part.days) days.set(date, day);
  if (part.updated && (!updated || part.updated > updated)) updated = part.updated;
  // Sin prisa: es un servicio público.
  await wait(500);
}

const snapshot = buildHydro(days, today, updated);
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const previous = previousText && JSON.parse(previousText);
const problem = findProblem(snapshot, previous);
if (problem) throw new Error(`No se publica la electricidad hidráulica: ${problem}.`);

// Si solo cambia la fecha de actualización, no hace falta otro commit.
const unchanged = previous && serialize({ ...snapshot, updated: previous.updated }) === previousText;
if (unchanged) {
  console.log(`Sin cambios: la última semana sigue siendo la del ${snapshot.week.start}.`);
} else {
  await writeFile(OUTPUT, serialize(snapshot));
  const { week } = snapshot;
  console.log(`Semana del ${week.start} al ${week.end}: ${week.energy} GWh (lo normal, ${week.normal}).`);
}
