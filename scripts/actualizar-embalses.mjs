// Descarga el último boletín hidrológico del MITECO y escribe public/data/embalses.json,
// el histórico por cuencas (embalses-historico.json) y sus copias en CSV.
// Uso: npm run embalses   (Node 22, sin dependencias)
import { readFile, writeFile } from "node:fs/promises";
import {
  archiveCsv,
  basinName,
  buildArchive,
  buildSnapshot,
  dedupeReservoirRows,
  describeDuplicates,
  findArchiveProblem,
  findDuplicateProblem,
  findProblem,
  missingReservoirs,
  replaceSums,
  reservoirsCsv,
  sameWeekYearsAgo,
  serialize,
  serializeArchive,
} from "./embalses.mjs";

const SERVICES = "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services";
const OUTPUT = new URL("../public/data/embalses.json", import.meta.url);
const ARCHIVE = new URL("../public/data/embalses-historico.json", import.meta.url);
const OUTPUT_CSV = new URL("../public/data/embalses.csv", import.meta.url);
const ARCHIVE_CSV = new URL("../public/data/embalses-historico.csv", import.meta.url);
const PAGE = 2000;

const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const byDates = (dates) => dates.map((d) => `fecha = DATE '${d}'`).join(" OR ");

/** Escribe solo si cambia, para no tocar el fichero (ni su fecha) sin motivo. */
async function writeIfChanged(file, text) {
  const before = await readFile(file, "utf8").catch(() => null);
  if (text !== before) await writeFile(file, text);
}

async function query(service, params) {
  const rows = [];
  for (;;) {
    const url = new URL(`${SERVICES}/${service}/FeatureServer/0/query`);
    url.search = new URLSearchParams({
      where: "1=1",
      returnGeometry: "false",
      f: "json",
      resultOffset: String(rows.length),
      resultRecordCount: String(PAGE),
      ...params,
    });
    const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
    if (!res.ok) throw new Error(`${service}: HTTP ${res.status}`);
    const body = await res.json();
    // ArcGIS devuelve los errores con un 200.
    if (body.error) throw new Error(`${service}: ${body.error.message}`);
    rows.push(...body.features.map((f) => ({ ...f.attributes, lon: f.geometry?.x, lat: f.geometry?.y })));
    if (!body.exceededTransferLimit || body.features.length === 0) return rows;
  }
}

/** El campo OBJECTID de cada servicio, que crece con cada carga del Ministerio. */
async function objectIdField(service) {
  const res = await fetch(`${SERVICES}/${service}/FeatureServer/0?f=json`, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${service}: HTTP ${res.status}`);
  const field = (await res.json()).objectIdField;
  if (!field) throw new Error(`${service}: no se encuentra el campo OBJECTID`);
  return field;
}

/** Quita las copias del Ministerio y avisa en el log; no publica si dan cifras distintas. */
function clean(service, rows, fields) {
  const result = dedupeReservoirRows(rows, fields);
  for (const line of describeDuplicates(service, result)) console.log(line);
  const problem = findDuplicateProblem(result);
  if (problem) throw new Error(`${service} tiene embalses repetidos con datos distintos: ${problem}.`);
  return result;
}

const [mapOid, totalOid] = await Promise.all([objectIdField("Embalses_Mapa"), objectIdField("Embalses_Total")]);
const current = clean(
  "Embalses_Mapa",
  (
    await query("Embalses_Mapa", {
      outFields: "*",
      orderByFields: mapOid,
      returnGeometry: "true",
      outSR: "4326",
    })
  ).map((r) => ({ ...r, id: r.EMBALSE_ID, date: isoDate(r.fecha), order: r[mapOid], water: r.agua_actual, capacity: r.agua_total })),
  ["water", "capacity", "energia_actual", "energia_total"],
).rows;
const dates = [...new Set(current.map((r) => isoDate(r.fecha)))];
if (dates.length !== 1) throw new Error(`Embalses_Mapa mezcla fechas: ${dates.join(", ")}`);
const [date] = dates;

// Las sumas por fecha contarían dos veces los embalses repetidos: se buscan las fechas
// con copias y solo de esas se bajan las filas, para sumar un dato por embalse.
const repeatedDates = [
  ...new Set(
    (
      await query("Embalses_Total", {
        where: "fecha IS NOT NULL AND EMBALSE_ID IS NOT NULL",
        groupByFieldsForStatistics: "fecha,EMBALSE_ID",
        outStatistics: JSON.stringify([{ statisticType: "count", onStatisticField: "EMBALSE_ID", outStatisticFieldName: "copies" }]),
        having: "COUNT(EMBALSE_ID) > 1",
        orderByFields: "fecha,EMBALSE_ID",
      })
    ).map((r) => isoDate(r.fecha)),
  ),
];
const repeated = repeatedDates.length
  ? clean(
      "Embalses_Total",
      (
        await query("Embalses_Total", {
          where: byDates(repeatedDates),
          outFields: `${totalOid},EMBALSE_ID,fecha,ambito_id,agua_actual,agua_total`,
          orderByFields: totalOid,
        })
      ).map((r) => ({
        id: r.EMBALSE_ID,
        date: isoDate(r.fecha),
        order: r[totalOid],
        basinId: r.ambito_id,
        water: r.agua_actual,
        capacity: r.agua_total,
      })),
      ["basinId", "water", "capacity"],
    ).rows
  : [];

const since = `${Number(date.slice(0, 4)) - 11}-01-01`;
const weeks = replaceSums(
  (
    await query("Embalses_Total", {
      where: `fecha >= DATE '${since}'`,
      groupByFieldsForStatistics: "fecha",
      outStatistics: JSON.stringify([
        { statisticType: "sum", onStatisticField: "agua_actual", outStatisticFieldName: "water" },
        { statisticType: "sum", onStatisticField: "agua_total", outStatisticFieldName: "capacity" },
      ]),
      orderByFields: "fecha",
    })
  ).map((r) => ({ date: isoDate(r.fecha), water: r.water, capacity: r.capacity })),
  repeated.filter((r) => r.date >= since),
  repeatedDates,
  ["date"],
);
const available = weeks.map((w) => w.date);

// El Ministerio actualiza los dos servicios con unos minutos de diferencia.
if (!available.includes(date)) {
  console.log(`El histórico aún no incluye el ${date}. Se reintentará en la próxima ejecución.`);
  process.exit(0);
}

const compare = {
  date,
  previous: available.filter((d) => d < date).at(-1) ?? null,
  years: Array.from({ length: 10 }, (_, i) => sameWeekYearsAgo(available, date, i + 1)),
};
const wanted = [compare.previous, ...compare.years].filter(Boolean);
const history = dedupeReservoirRows(
  (
    await query("Embalses_Total", {
      where: byDates(wanted),
      outFields: `${totalOid},EMBALSE_ID,fecha,agua_actual`,
      orderByFields: "fecha,EMBALSE_ID",
    })
  ).map((r) => ({ id: r.EMBALSE_ID, date: isoDate(r.fecha), order: r[totalOid], water: r.agua_actual })),
).rows;

const previousText = await readFile(OUTPUT, "utf8").catch(() => null);
const published = previousText ? JSON.parse(previousText) : null;
const snapshot = buildSnapshot(
  current,
  history,
  compare,
  weeks.filter((w) => w.date >= (compare.years.at(-1) ?? since) && w.date <= date),
);
snapshot.missingReservoirs = missingReservoirs(snapshot.reservoirs, published);
const problem = findProblem(snapshot, published);
if (problem) throw new Error(`No se publica el boletín del ${date}: ${problem}.`);

// Todo el histórico desde 1988, por cuencas. Va aparte porque pesa más que el boletín.
const names = new Map(current.map((r) => [r.ambito_id, basinName(r.ambito_nombre)]));
const archive = buildArchive(
  replaceSums(
    (
      await query("Embalses_Total", {
        where: "agua_actual IS NOT NULL AND fecha IS NOT NULL",
        groupByFieldsForStatistics: "fecha,ambito_id",
        outStatistics: JSON.stringify([
          { statisticType: "sum", onStatisticField: "agua_actual", outStatisticFieldName: "water" },
          { statisticType: "sum", onStatisticField: "agua_total", outStatisticFieldName: "capacity" },
        ]),
        orderByFields: "fecha,ambito_id",
      })
    ).map((r) => ({ date: isoDate(r.fecha), basinId: r.ambito_id, water: r.water, capacity: r.capacity })),
    repeated.filter((r) => r.water != null),
    repeatedDates,
    ["date", "basinId"],
  ),
  names,
);
const archiveProblem = findArchiveProblem(archive, snapshot);
if (archiveProblem) throw new Error(`El histórico no cuadra con el boletín del ${date}: ${archiveProblem}.`);
await writeIfChanged(ARCHIVE, serializeArchive(archive));
await writeIfChanged(ARCHIVE_CSV, archiveCsv(archive));
await writeIfChanged(OUTPUT_CSV, reservoirsCsv(snapshot));

const text = serialize(snapshot);
if (text === previousText) {
  console.log(`Sin cambios: el último boletín sigue siendo el del ${date}.`);
} else {
  await writeFile(OUTPUT, text);
  console.log(`Boletín del ${date}: ${snapshot.reservoirs.length} embalses, ${snapshot.totals.water} hm³.`);
}
