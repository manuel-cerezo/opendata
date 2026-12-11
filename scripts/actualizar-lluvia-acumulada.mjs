// Descarga la lluvia acumulada desde el 1 de octubre en las estaciones del boletín
// hidrológico del MITECO y la de las mismas fechas de los años anteriores, y
// escribe public/data/lluvia-acumulada.json. Uso: npm run lluvia-acumulada   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { buildRainYear, findProblem, hydroYear, serialize } from "./lluvia-acumulada.mjs";

const SERVICE =
  "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services/Pluviometros_Total/FeatureServer/0/query";
const OUTPUT = new URL("../public/data/lluvia-acumulada.json", import.meta.url);
const PAGE = 2000;

const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const statistics = (...stats) =>
  JSON.stringify(stats.map(([type, field, name]) => ({ statisticType: type, onStatisticField: field, outStatisticFieldName: name })));

/** El servidor suma por grupos: así no hay que bajar las 100.000 filas semanales. */
async function query(params) {
  const rows = [];
  for (;;) {
    const url = new URL(SERVICE);
    url.search = new URLSearchParams({
      returnGeometry: "false",
      f: "json",
      resultOffset: String(rows.length),
      resultRecordCount: String(PAGE),
      ...params,
    });
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`Pluviometros_Total: HTTP ${res.status}`);
    const body = await res.json();
    // ArcGIS devuelve los errores con un 200.
    if (body.error) throw new Error(`Pluviometros_Total: ${body.error.message} ${body.error.details ?? ""}`);
    rows.push(...body.features.map((f) => f.attributes));
    if (!body.exceededTransferLimit || body.features.length === 0) return rows;
  }
}

// Qué semanas hay de cada año hidrológico.
const weeks = (
  await query({
    where: "1=1",
    groupByFieldsForStatistics: "Años,Orden_Semana",
    outStatistics: statistics(["max", "Fecha", "fecha"]),
    orderByFields: "Años,Orden_Semana",
  })
).map((r) => ({ year: hydroYear(r["Años"]), week: r.Orden_Semana, date: isoDate(r.fecha) }));

const latest = weeks.reduce((a, b) => (b.date > a.date ? b : a));
const last = Math.max(...weeks.filter((w) => w.year === latest.year).map((w) => w.week));

// Lo que llovió en cada estación de la semana 1 a esa, cada año.
const totals = (
  await query({
    where: `Orden_Semana <= ${last}`,
    groupByFieldsForStatistics: "pluviometro_id,pluviometro_nombre,zona_nombre,Años",
    outStatistics: statistics(["sum", "Precipitacion", "lluvia"], ["count", "Precipitacion", "semanas"]),
    orderByFields: "pluviometro_id,Años,pluviometro_nombre,zona_nombre",
  })
).map((r) => ({
  id: r.pluviometro_id,
  name: r.pluviometro_nombre,
  zone: r.zona_nombre,
  year: hydroYear(r["Años"]),
  rain: r.lluvia,
  count: r.semanas,
}));

const snapshot = buildRainYear(weeks, totals);

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const problem = findProblem(snapshot, previousText && JSON.parse(previousText));
if (problem) throw new Error(`No se publica la lluvia acumulada del ${snapshot.date}: ${problem}.`);

const text = serialize(snapshot);
if (text === previousText) {
  console.log(`Sin cambios: la lluvia acumulada sigue siendo la del ${snapshot.date}.`);
} else {
  await writeFile(OUTPUT, text);
  const { rain, normal } = snapshot.peninsula;
  console.log(
    `Lluvia desde el ${snapshot.start} hasta el ${snapshot.date} (${snapshot.weeks} semanas): ` +
      `${rain} l/m² en la península, lo normal son ${normal} (medias desde ${snapshot.since}).`,
  );
}
