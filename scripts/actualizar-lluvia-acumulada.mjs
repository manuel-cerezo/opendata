// Descarga la lluvia acumulada desde el 1 de octubre en las estaciones del boletín
// hidrológico del MITECO y la de las mismas fechas de los años anteriores, y
// escribe public/data/lluvia-acumulada.json. Uso: npm run lluvia-acumulada   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import { cleanStations } from "./duplicados.mjs";
import { buildRainYear, findProblem, hydroYear, serialize, sumRainRows } from "./lluvia-acumulada.mjs";

const SERVICE =
  "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services/Pluviometros_Total/FeatureServer/0/query";
const OUTPUT = new URL("../public/data/lluvia-acumulada.json", import.meta.url);
const PAGE = 2000;

const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const byDates = (dates) => dates.map((d) => `Fecha = DATE '${d}'`).join(" OR ");
const statistics = (...stats) =>
  JSON.stringify(stats.map(([type, field, name]) => ({ statisticType: type, onStatisticField: field, outStatisticFieldName: name })));

/** El servidor suma por grupos: así no hay que bajar las 100.000 filas semanales. */
async function query(params) {
  const rows = [];
  for (;;) {
    // Por POST: la lista de fechas con copias puede no caber en una URL.
    const res = await fetch(SERVICE, {
      method: "POST",
      body: new URLSearchParams({
        returnGeometry: "false",
        f: "json",
        resultOffset: String(rows.length),
        resultRecordCount: String(PAGE),
        ...params,
      }),
      signal: AbortSignal.timeout(60_000),
    });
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

/** El campo OBJECTID del servicio, que crece con cada carga del Ministerio. */
async function objectIdField() {
  const res = await fetch(SERVICE.replace(/\/query$/, "?f=json"), { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`Pluviometros_Total: HTTP ${res.status}`);
  const field = (await res.json()).objectIdField;
  if (!field) throw new Error("Pluviometros_Total: no se encuentra el campo OBJECTID");
  return field;
}

// La suma por estación y año contaría dos veces las semanas que el Ministerio cargue
// repetidas (como hizo con los embalses el 8/12/2026, OD-74): se buscan las fechas con
// copias, se dejan fuera de la suma del servidor y se suman aquí con una fila por estación.
const repeatedDates = [
  ...new Set(
    (
      await query({
        where: `Orden_Semana <= ${last} AND Fecha IS NOT NULL AND pluviometro_id IS NOT NULL`,
        groupByFieldsForStatistics: "Fecha,pluviometro_id",
        outStatistics: statistics(["count", "pluviometro_id", "copies"]),
        having: "COUNT(pluviometro_id) > 1",
        orderByFields: "Fecha,pluviometro_id",
      })
    ).map((r) => isoDate(r.Fecha)),
  ),
];
let repeated = [];
if (repeatedDates.length) {
  const oid = await objectIdField();
  repeated = sumRainRows(
    cleanStations(
      "Pluviometros_Total",
      (
        await query({
          where: `Orden_Semana <= ${last} AND (${byDates(repeatedDates)})`,
          outFields: `${oid},pluviometro_id,pluviometro_nombre,zona_nombre,Años,Fecha,Precipitacion`,
          orderByFields: oid,
        })
      ).map((r) => ({
        id: r.pluviometro_id,
        date: isoDate(r.Fecha),
        order: r[oid],
        name: r.pluviometro_nombre,
        zone: r.zona_nombre,
        year: hydroYear(r["Años"]),
        rain: r.Precipitacion,
      })),
      ["rain"],
    ),
  );
}

// Lo que llovió en cada estación de la semana 1 a esa, cada año.
const totals = (
  await query({
    where: repeatedDates.length
      ? `Orden_Semana <= ${last} AND (Fecha IS NULL OR NOT (${byDates(repeatedDates)}))`
      : `Orden_Semana <= ${last}`,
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
totals.push(...repeated);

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
