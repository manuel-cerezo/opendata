// Casa cada embalse del boletín con su contorno del Inventario de Presas y
// Embalses del MITECO y escribe public/data/siluetas.json.
// Uso: npm run siluetas   (Node 22, sin dependencias)
//
// Es un dato estático: solo hay que repetirlo si cambia la lista de embalses
// del boletín o el inventario. Al final lista los casos que hay que mirar a mano;
// las correcciones van en scripts/siluetas-manual.mjs.
import { readFile, writeFile } from "node:fs/promises";
import { MANUAL } from "./siluetas-manual.mjs";
import { cleanCapacity, matchReservoirs, serialize, silhouette } from "./siluetas.mjs";

const SERVICE =
  "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services/UP_Presas_y_embalses/FeatureServer/1/query";
const BULLETIN = new URL("../public/data/embalses.json", import.meta.url);
const OUTPUT = new URL("../public/data/siluetas.json", import.meta.url);
const PAGE = 1000;

const SOURCE = {
  name: "Inventario de Presas y Embalses",
  author: "© Ministerio para la Transición Ecológica y el Reto Demográfico",
  url: "https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/agua/inventario-presas-embalses.html",
  scale: "1:25.000",
  updated: "2021-12-31",
};

async function inventory() {
  const features = [];
  for (;;) {
    const url = new URL(SERVICE);
    url.search = new URLSearchParams({
      where: "1=1",
      outFields: "CODIGO,NOMBRE,NMN_CAPAC",
      returnGeometry: "true",
      outSR: "4326",
      // Unos 10 m: de sobra para un dibujo de unos cientos de píxeles.
      maxAllowableOffset: "0.0001",
      geometryPrecision: "5",
      orderByFields: "FID",
      resultOffset: String(features.length),
      resultRecordCount: String(PAGE),
      f: "json",
    });
    const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`Inventario: HTTP ${res.status}`);
    const body = await res.json();
    // ArcGIS devuelve los errores con un 200.
    if (body.error) throw new Error(`Inventario: ${body.error.message}`);
    features.push(...body.features);
    if (!body.exceededTransferLimit || body.features.length === 0) break;
  }
  return features
    .filter((f) => f.geometry?.rings?.length)
    .map((f) => {
      const points = f.geometry.rings.flat();
      const lons = points.map((p) => p[0]);
      const lats = points.map((p) => p[1]);
      return {
        code: f.attributes.CODIGO,
        name: f.attributes.NOMBRE ?? "",
        capacity: cleanCapacity(f.attributes.NMN_CAPAC),
        rings: f.geometry.rings,
        bbox: [Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)],
      };
    });
}

const { reservoirs } = JSON.parse(await readFile(BULLETIN, "utf8"));
const features = await inventory();
if (features.length < 3000) throw new Error(`El inventario trae solo ${features.length} embalses`);

const rows = matchReservoirs(reservoirs, features, MANUAL);
const byslug = new Map(reservoirs.map((r) => [r.slug, r]));
for (const row of rows) {
  if (row.status === "sin") continue;
  const r = byslug.get(row.slug);
  row.shape = silhouette(row.feature.rings, [r.lon, r.lat]);
}

const output = serialize(SOURCE, rows);
await writeFile(OUTPUT, output);

const count = (status) => rows.filter((row) => row.status === status).length;
console.log(
  `siluetas.json: ${count("ok") + count("dudoso")} de ${rows.length} embalses ` +
    `(${count("dudoso")} dudosos), ${Math.round(Buffer.byteLength(output) / 1024)} KB`,
);
const line = (row) =>
  row.code === null
    ? `  ${row.slug} (${row.name}): ${row.reason}`
    : `  ${row.slug} (${row.name}) -> ${row.code} ${row.feature.name}: ${row.km} km, ` +
      `nombre ${row.nameScore}, capacidad ${row.capacityRatio ?? "?"} — ${row.reason}`;
for (const status of ["dudoso", "sin"]) {
  const list = rows.filter((row) => row.status === status);
  if (!list.length) continue;
  console.log(status === "dudoso" ? "\nSe dibujan, pero hay que mirarlos:" : "\nSin silueta:");
  for (const row of list) console.log(line(row));
}
// Para revisar el resultado de un embalse: SILUETA=slug npm run siluetas
const look = process.env.SILUETA;
if (look) console.log(rows.find((row) => row.slug === look));
