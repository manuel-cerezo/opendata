// Descarga de Red Eléctrica (REData) la electricidad de cada fuente y la demanda
// de toda España, y escribe public/data/electricidad.json. Uso: npm run electricidad
// (Node 22, sin dependencias). Sus condiciones piden citar la fuente y la fecha.
import { readFile, writeFile } from "node:fs/promises";
import { buildElectricity, findProblem, mergeDays, neededRanges, parseDays, serialize } from "./electricidad.mjs";
import { chunks } from "./hidraulica.mjs";

const API = "https://apidatos.ree.es/es/datos";
const WIDGETS = ["generacion/estructura-generacion", "demanda/evolucion"];
const OUTPUT = new URL("../public/data/electricidad.json", import.meta.url);

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getDays(widget, start, end) {
  const url = `${API}/${widget}?start_date=${start}T00:00&end_date=${end}T23:59&time_trunc=day`;
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(90_000) });
      const body = await res.json();
      if (!res.ok || body.errors) throw new Error(body.errors?.[0]?.description ?? `HTTP ${res.status}`);
      return parseDays(body);
    } catch (error) {
      if (attempt === 3) throw new Error(`REData ${widget} ${start}–${end}: ${error.message}`);
      await wait(5000 * attempt);
    }
  }
}

// La fecha de hoy en España: los días de REData van en hora peninsular.
const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
const { from, to, pastWeeks } = neededRanges(today);

const days = new Map();
let updated = null;
for (const widget of WIDGETS) {
  for (const { start, end } of [...chunks(from, to), ...pastWeeks]) {
    const part = await getDays(widget, start, end);
    mergeDays(days, part.days);
    if (part.updated && (!updated || part.updated > updated)) updated = part.updated;
    // Sin prisa: es un servicio público.
    await wait(500);
  }
}

const snapshot = buildElectricity(days, today, updated);
const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const previous = previousText && JSON.parse(previousText);
const problem = findProblem(snapshot, previous);
if (problem) throw new Error(`No se publica la electricidad: ${problem}.`);

// Si solo cambia la fecha de actualización, no hace falta otro commit.
const unchanged = previous && serialize({ ...snapshot, updated: previous.updated }) === previousText;
if (unchanged) {
  console.log(`Sin cambios: la última semana sigue siendo la del ${snapshot.weeks.at(-1).start}.`);
} else {
  await writeFile(OUTPUT, serialize(snapshot));
  const week = snapshot.weeks.at(-1);
  console.log(
    `Semana del ${week.start} al ${week.end}: ${week.total} GWh, ${week.renewable} % renovable` +
      ` (lo normal, ${snapshot.normal.renewable} %); demanda ${week.demand} GWh (lo normal, ${snapshot.normal.demand}).`,
  );
}
