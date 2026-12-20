// Genera los iconos del sitio a partir de public/favicon.svg: favicon.ico
// (16, 32 y 48 px), los PNG de 48, 96, 192 y 512 px, apple-touch-icon.png
// (180 px, sobre el fondo del tema) y site.webmanifest.
// Necesita Chrome. Uso: npm run iconos
import { readFile, writeFile } from "node:fs/promises";
import { canvas } from "@manuel-cerezo/savia/tokens";
import { chromium } from "playwright-core";
import { APPLE_SIZE, ICO_SIZES, PNG_SIZES, ico, manifest, pngName } from "./iconos.mjs";

const OUT = "public";
/** El papel claro de Savia (el de <meta name="theme-color">), también el color del tema del manifiesto. */
const BACKGROUND = canvas.light;
/** En iOS el icono ocupa casi toda la baldosa, con un margen para las esquinas redondeadas. */
const APPLE_SCALE = 0.84;

const svg = await readFile(`${OUT}/favicon.svg`);
const src = `data:image/svg+xml;base64,${svg.toString("base64")}`;

const browser = await chromium.launch({ channel: "chrome" });
let page;

async function render(size, { background = "transparent", scale = 1 } = {}) {
  await page.setViewportSize({ width: size, height: size });
  const side = Math.round(size * scale);
  await page.setContent(
    `<body style="margin:0;width:${size}px;height:${size}px;display:grid;place-items:center;background:${background}">
       <img src="${src}" width="${side}" height="${side}" style="display:block">
     </body>`,
  );
  await page.locator("img").evaluate((img) => img.decode());
  return page.screenshot({ omitBackground: background === "transparent" });
}

// Chrome se cierra también si algo falla, para no dejarlo abierto.
try {
  page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const size of PNG_SIZES) await writeFile(`${OUT}/${pngName(size)}`, await render(size));
  const small = [];
  for (const size of ICO_SIZES) small.push(await render(size));
  await writeFile(`${OUT}/favicon.ico`, ico(small));
  await writeFile(`${OUT}/apple-touch-icon.png`, await render(APPLE_SIZE, { background: BACKGROUND, scale: APPLE_SCALE }));
  await writeFile(`${OUT}/site.webmanifest`, `${JSON.stringify(manifest({ background: BACKGROUND }), null, 2)}\n`);
} finally {
  await browser.close();
}
console.log(`Iconos en ${OUT}/: favicon.ico, ${PNG_SIZES.map(pngName).join(", ")}, apple-touch-icon.png y site.webmanifest`);
