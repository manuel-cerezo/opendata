// Escribe src/data/provinciasEmbalses.json: la provincia (o las provincias) de
// cada embalse del boletín, según el Inventario de Presas y Embalses del MITECO.
// Uso: npm run provincias-embalses   (Node 22, sin dependencias)
//
// Es un dato estático, como las siluetas: solo hay que repetirlo si cambia la
// lista de embalses del boletín (o después de npm run siluetas). Al final lista
// los embalses que han salido de la presa más cercana y los que no tienen.
import { readFile, writeFile } from "node:fs/promises";
import { reservoirProvinces, serialize } from "./provincias-embalses.mjs";

const SERVICE =
  "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services/UP_Presas_y_embalses/FeatureServer";
const BULLETIN = new URL("../public/data/embalses.json", import.meta.url);
const SHAPES = new URL("../public/data/siluetas.json", import.meta.url);
const OUTPUT = new URL("../src/data/provinciasEmbalses.json", import.meta.url);
const PAGE = 2000;

const SOURCE = {
  name: "Inventario de Presas y Embalses",
  author: "© Ministerio para la Transición Ecológica y el Reto Demográfico",
  url: "https://www.miteco.gob.es/es/cartografia-y-sig/ide/descargas/agua/inventario-presas-embalses.html",
};

/** Todas las filas de una capa, de PAGE en PAGE. */
async function query(layer, params) {
  const features = [];
  for (;;) {
    const url = new URL(`${SERVICE}/${layer}/query`);
    url.search = new URLSearchParams({
      where: "1=1",
      orderByFields: "FID",
      resultOffset: String(features.length),
      resultRecordCount: String(PAGE),
      f: "json",
      ...params,
    });
    const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
    if (!res.ok) throw new Error(`Inventario: HTTP ${res.status}`);
    const body = await res.json();
    // ArcGIS devuelve los errores con un 200.
    if (body.error) throw new Error(`Inventario: ${body.error.message}`);
    features.push(...body.features);
    if (!body.exceededTransferLimit || body.features.length === 0) return features;
  }
}

const embalses = new Map(
  (await query(1, { outFields: "CODIGO,PROVINCIA", returnGeometry: "false" })).map((f) => [
    f.attributes.CODIGO,
    f.attributes.PROVINCIA,
  ]),
);
const dams = (await query(0, { outFields: "NOMBRE,PROVINCIA", returnGeometry: "true", outSR: "4326" }))
  .filter((f) => f.geometry)
  .map((f) => ({ name: f.attributes.NOMBRE, province: f.attributes.PROVINCIA, lon: f.geometry.x, lat: f.geometry.y }));
if (embalses.size < 3000 || dams.length < 3000) {
  throw new Error(`El inventario trae solo ${embalses.size} embalses y ${dams.length} presas`);
}

const { reservoirs } = JSON.parse(await readFile(BULLETIN, "utf8"));
const { shapes } = JSON.parse(await readFile(SHAPES, "utf8"));
const rows = reservoirProvinces(reservoirs, shapes, embalses, dams);
await writeFile(OUTPUT, serialize(SOURCE, rows));

const withProvince = rows.filter((row) => row.provinces.length).length;
console.log(`provinciasEmbalses.json: ${withProvince} de ${rows.length} embalses`);
const byDam = rows.filter((row) => row.from === "presa");
if (byDam.length) {
  console.log("\nPor la presa más cercana (hay que mirarlos):");
  for (const row of byDam) console.log(`  ${row.slug} (${row.name}) -> ${row.dam}, ${row.km} km: ${row.provinces.join(", ")}`);
}
const without = rows.filter((row) => !row.provinces.length);
if (without.length) {
  console.log("\nSin provincia:");
  for (const row of without) console.log(`  ${row.slug} (${row.name})`);
}
