// Descarga VT323, la fuente del teletexto, del repositorio google/fonts (en un
// commit fijo), deja solo los caracteres que usa la web y la escribe en woff2 en
// src/assets/fonts/, con su licencia. Escribe también src/fonts.css. El resto de
// la web usa Geist, que trae Savia (@manuel-cerezo/savia/fonts.css).
// Uso: npm run fuentes
//
// Vite pone un hash en el nombre de cada woff2 al construir, así que se sirven
// desde /assets/ con caché inmutable (public/_headers).
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import subsetFont from "subset-font";
import { createFontStack } from "@capsizecss/core";
import vt323 from "@capsizecss/metrics/vT323";
import courierNew from "@capsizecss/metrics/courierNew";
import { FACES, LICENSES, sourceUrl, stylesheet, subsetText, unicodeRange } from "./fuentes.mjs";

const OUT = new URL("../src/assets/fonts/", import.meta.url);
const CSS = new URL("../src/fonts.css", import.meta.url);

async function download(path) {
  const res = await fetch(sourceUrl(path));
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

await mkdir(OUT, { recursive: true });
const text = subsetText();
// Quita las caras que ya no se sirven (las de antes de Savia, p. ej.).
const keep = new Set([...FACES.map((f) => `${f.file}.woff2`), ...LICENSES.map((l) => `OFL-${l.family}.txt`)]);
for (const name of await readdir(OUT)) if (!keep.has(name)) await rm(new URL(name, OUT));

for (const face of FACES) {
  const ttf = await download(face.source);
  const woff2 = await subsetFont(ttf, text, { targetFormat: "woff2", variationAxes: face.axes });
  await writeFile(new URL(`${face.file}.woff2`, OUT), woff2);
  console.log(`${face.file}.woff2  ${(woff2.length / 1024).toFixed(1)} KB (de ${(ttf.length / 1024).toFixed(0)} KB)`);
}
for (const license of LICENSES) {
  await writeFile(new URL(`OFL-${license.family}.txt`, OUT), await download(license.source));
}

// Courier New está en Windows, macOS e iOS; en Android local() falla y se usa
// la siguiente fuente de la lista. Solo cubre el texto: los símbolos siguen
// saliendo de la fuente del sistema, sin encoger.
const fallbacks = [[vt323, courierNew]].map((stack) => createFontStack(stack, { fontFaceProperties: { unicodeRange: unicodeRange() } }).fontFaces);
await writeFile(CSS, stylesheet(fallbacks.join("\n")));
console.log("src/fonts.css");
