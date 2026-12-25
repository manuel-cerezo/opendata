// Genera public/og/*.png, las imágenes que salen al compartir un enlace:
// capturas del build local servido con `vite preview` (hay que compilarlo antes),
// nunca de la web publicada, recortadas a 1200 × 630.
// Necesita Chrome. Uso: npm run miniaturas, o npm run miniaturas -- vivienda para hacer solo esa.
// Antes de guardar nada comprueba cada captura (`check` y `minBytes`). Si alguna
// falla, no escribe ninguna y termina con error: el flujo de los embalses se queda
// con las de antes en vez de publicar una imagen rota.
import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { preview } from "vite";

// Solo es el texto que sale en la imagen: no se visita.
const ADDRESS = "opendata.manuelcerezo.com";
const OUT = "public/og";

const { date } = JSON.parse(await readFile("public/data/embalses.json", "utf8"));
const { year: burnedYear } = JSON.parse(await readFile("public/data/incendios.json", "utf8"));
const day = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
const bulletin = `Boletín del ${day}`;

/** El mapa de la portada: solo el mapa y su leyenda, con la dirección arriba. */
function trimMap({ address, title, text, footer }) {
  // Con selectores precisos: el propio mapa también es un role=group (OD-76).
  const find = (selector) => {
    const el = document.querySelector(selector);
    if (!el) throw new Error(`No está ${selector}`);
    return el;
  };
  find("footer").remove();
  // Los botones de las capas y el de la tabla.
  find('[aria-label="Capa del mapa"]').parentElement.remove();
  find('[aria-label="Zoom del mapa"]').remove();
  find("header nav").remove();
  find("header button").parentElement.remove();
  const url = document.createElement("span");
  url.textContent = address;
  url.style.cssText = "margin-left:auto;font-size:20px;font-weight:500";
  find("header > div").append(url);

  const legend = find("main [aria-live]");
  legend.style.cssText = "width:300px;min-height:0;max-height:none;overflow:visible;padding:22px;font-size:21px;line-height:1.3";
  const heading = legend.querySelector("h1");
  heading.style.fontSize = "42px";
  if (title) heading.textContent = title;
  const total = legend.querySelector("p");
  // Las comparaciones con otras fechas no caben.
  total.textContent = text ?? total.textContent.replace(/ Son .*/, "");
  if (footer) {
    const p = document.createElement("p");
    p.textContent = footer;
    p.style.cssText = "margin-top:10px;font-size:17px;opacity:.75";
    total.after(p);
  }
  // En una imagen no se pulsa ni se arrastra.
  [...legend.querySelectorAll("p")].find((p) => p.textContent.startsWith("Pulsa"))?.remove();
}

/** Que se vea el mapa entero con sus embalses, la leyenda completa y nada más encima. */
function checkMap() {
  const problems = [];
  const map = document.querySelector('main svg[aria-label^="Mapa"]');
  const box = map?.getBoundingClientRect();
  if (!map) problems.push("no está el mapa");
  else if (box.width < innerWidth * 0.8 || box.height < innerHeight * 0.8) problems.push("el mapa no ocupa la imagen");
  else if (map.querySelectorAll("circle").length < 100) problems.push("el mapa no tiene los embalses");
  const legend = document.querySelector("main [aria-live]");
  if (!legend?.querySelector("h1")) problems.push("no está la leyenda");
  else if (legend.scrollHeight > legend.clientHeight + 1 || legend.getBoundingClientRect().bottom > innerHeight)
    problems.push("la leyenda no cabe");
  if (document.querySelector('[aria-label="Capa del mapa"], [aria-label="Zoom del mapa"]'))
    problems.push("se ven los botones del mapa");
  return problems;
}

/** Que lo que se recorta de la página esté en la tarjeta y se vea. */
function checkCard() {
  const visual = document.querySelector("[data-card] [data-visual]");
  const box = visual?.getBoundingClientRect();
  if (!visual) return ["no está el contenido"];
  if (box.width < 200 || box.height < 100) return ["el contenido no se ve"];
  return [];
}

/** Que el teletexto tenga su titular y quepa en la imagen. */
function checkTeletext() {
  const screen = document.querySelector("main").firstElementChild;
  const problems = [];
  if (!screen.querySelector("h1")?.textContent.trim()) problems.push("no está el titular");
  if (screen.getBoundingClientRect().bottom > innerHeight + 1) problems.push("no cabe en la imagen");
  return problems;
}

/** Las demás secciones: el título a la izquierda y, a la derecha, un trozo de la página. */
function makeCard({ address, title, text, caption, selector, max, height }) {
  const visual = document.querySelector(selector);
  const brand = document.querySelector("header a");
  const card = document.createElement("div");
  card.dataset.card = "";
  card.style.cssText = "position:fixed;inset:0;z-index:99;background:var(--sv-background);display:flex;flex-direction:column";
  card.innerHTML = `
    <div style="display:flex;align-items:center;height:44px;padding:0 22px;border-bottom:1px solid var(--sv-foreground)">
      <span style="margin-left:auto;font-size:15px;font-weight:500">${address}</span>
    </div>
    <div style="flex:1;display:grid;grid-template-columns:270px 1fr;gap:34px;align-items:center;padding:0 30px;min-height:0">
      <div>
        <h1 style="font-size:43px;line-height:1.04">${title}</h1>
        <p style="margin-top:14px;font-size:18px;line-height:1.35;color:var(--sv-muted)">${text}</p>
      </div>
      <div>${caption ? `<h3 style="font-size:20px;margin-bottom:10px">${caption}</h3>` : ""}</div>
    </div>`;
  card.firstElementChild.prepend(brand);
  if (max) [...visual.children].slice(max).forEach((el) => el.remove());
  if (height) visual.style.height = `${height}px`;
  visual.style.margin = "0";
  visual.dataset.visual = "";
  card.lastElementChild.lastElementChild.append(visual);
  document.body.append(card);
}

/** Deja la pantalla del teletexto sin botones, con la dirección en vez del reloj. */
function trimTeletext({ address, footer }) {
  const main = document.querySelector("main");
  main.style.cssText = "max-width:none;width:100%;padding:34px 64px;animation:none";
  const screen = main.firstElementChild;
  const [header, banner, body, ...rest] = screen.children;
  rest.forEach((el) => el.remove());

  screen.style.fontSize = "38px";
  header.children[2].remove();
  // Una copia del reloj, para que React no vuelva a poner la hora.
  const clock = header.lastElementChild;
  const url = clock.cloneNode();
  url.textContent = address;
  clock.replaceWith(url);
  banner.style.margin = "10px 0 24px";
  banner.querySelector("h1").style.fontSize = "92px";
  body.style.minHeight = "0";

  if (footer) {
    const p = document.createElement("p");
    p.textContent = footer;
    p.style.cssText = "position:absolute;left:64px;bottom:18px;color:var(--color-tt-note);font-size:30px";
    screen.append(p);
  }
}

/** La portada: se quita el índice de páginas. */
function trimFront() {
  document.querySelector("main").firstElementChild.children[2].lastElementChild.remove();
}

/** Las clasificaciones: los primeros puestos, que no caben todos. */
function trimRanking() {
  const body = document.querySelector("main").firstElementChild.children[2];
  [...body.children].slice(8).forEach((row) => row.remove());
}

/** El tiempo: la previsión caduca, así que el mapa va liso y con una nube al lado. */
function drawWeather() {
  const [map, text] = document.querySelector("main").firstElementChild.children[2].firstElementChild.children;
  const svg = map.querySelector("svg");
  svg.querySelector("path").setAttribute("fill", "#00ff00");
  map.lastElementChild.remove();
  map.parentElement.style.gridTemplateColumns = "1fr 1fr";
  svg.style.height = "370px";

  const cloud = [
    "         wwwww          ",
    "       wwwwwwwww        ",
    "      wwwwwwwwwww       ",
    "   wwwwwwwwwwwwwwwww    ",
    " wwwwwwwwwwwwwwwwwwwww  ",
    "wwwwwwwwwwwwwwwwwwwwwwww",
    "wwwwwwwwwwwwwwwwwwwwwwww",
    " wwwwwwwwwwwwwwwwwwwwww ",
    "                        ",
    "   c    c    c    c     ",
    "   c    c    c    c     ",
    "                        ",
    "     c    c    c    c   ",
    "     c    c    c    c   ",
  ];
  const cells = cloud.flatMap((row, y) =>
    [...row].flatMap((c, x) =>
      c === " " ? [] : `<rect x="${x * 6}" y="${y * 6}" width="5.4" height="5.4" fill="${c === "w" ? "var(--color-tt-white)" : "var(--color-tt-cyan)"}"/>`,
    ),
  );
  text.style.cssText = "padding-top:14px;text-align:center";
  text.innerHTML = `<svg viewBox="0 0 144 84" style="display:block;width:400px;margin:0 auto 34px">${cells.join("")}</svg>
    <p style="color:#ff0">El tiempo de esta semana,</p><p style="color:#0ff">como en la tele de siempre</p>`;
}

const THUMBNAILS = [
  // Bien hechas pesan unos 180 KB; sin el mapa, unos 45 KB.
  { file: "mapa", path: "/", steps: [trimMap], minBytes: 100_000, footer: bulletin },
  {
    file: "embalses",
    path: "/",
    steps: [trimMap],
    minBytes: 100_000,
    title: "¿Cuánta agua queda?",
    text: "En cada embalse y en cada cuenca de España, semana a semana.",
  },
  { file: "teletexto", path: "/embalses/teletexto", steps: [trimFront, trimTeletext], footer: bulletin },
  { file: "teletexto-llenos", path: "/embalses/teletexto/221", steps: [trimRanking, trimTeletext], footer: bulletin },
  { file: "teletexto-vacios", path: "/embalses/teletexto/222", steps: [trimRanking, trimTeletext], footer: bulletin },
  { file: "teletexto-lluvia", path: "/embalses/teletexto/888", steps: [drawWeather, trimTeletext] },
  {
    file: "indicadores",
    path: "/indicadores",
    steps: [makeCard],
    title: "Los números de España",
    text: "Inflación, PIB, paro, población, defunciones, vivienda, hipotecas y turismo, con datos del INE y del Banco de España.",
    caption: "Inflación (IPC)",
    selector: '[aria-label="Inflación (IPC)"]',
    height: 290,
  },
  {
    // Sin el valor en el texto: la miniatura solo se rehace con cada boletín de embalses.
    file: "euribor",
    path: "/euribor",
    steps: [makeCard],
    title: "Euríbor e hipotecas",
    text: "El Euríbor a un año y el interés medio de las hipotecas, mes a mes desde 1999.",
    caption: "Euríbor y tipo medio de las hipotecas",
    selector: '[aria-label="Euríbor a un año y tipo medio de las hipotecas desde 1999"]',
    height: 290,
  },
  {
    // Sin precios en el texto: la miniatura solo se rehace con cada boletín de embalses.
    file: "carburantes",
    path: "/carburantes",
    steps: [makeCard],
    title: "Gasolina y diésel",
    text: "Lo que cuesta hoy en cada provincia y cómo ha cambiado, día a día.",
    caption: "Precio medio en España",
    selector: '[aria-label^="Precio medio de la gasolina 95 y del diésel en España"]',
    height: 290,
  },
  {
    // Sin cifras en el texto, por lo mismo.
    file: "electricidad",
    path: "/electricidad",
    steps: [makeCard],
    title: "¿De dónde sale la electricidad?",
    text: "Eólica, solar, nuclear, gas… semana a semana, con datos de Red Eléctrica.",
    caption: "Electricidad producida cada semana",
    selector: '[aria-label^="Electricidad producida en España cada semana"]',
    height: 290,
  },
  {
    // Sin cifras en el texto, como la de carburantes.
    file: "paro",
    path: "/paro",
    steps: [makeCard],
    title: "El paro, provincia a provincia",
    text: "El paro registrado de cada mes y la tasa de la EPA, con datos del SEPE y del INE.",
    caption: "Paro registrado en España",
    selector: '[aria-label^="Paro registrado en España"]',
    height: 290,
  },
  {
    // Sin cifras en el texto: la miniatura solo se rehace con cada boletín de embalses.
    file: "trafico",
    path: "/trafico",
    steps: [makeCard],
    title: "Muertos en la carretera",
    text: "Cuántas personas mueren en las carreteras de España, cada año desde 1993, con datos de la DGT.",
    caption: "Muertos en carreteras interurbanas cada año",
    selector: '[aria-label^="Muertos en carreteras interurbanas cada año"]',
    height: 290,
  },
  {
    // Sin cifras en el texto, como la de tráfico.
    file: "vivienda",
    path: "/vivienda",
    steps: [makeCard],
    title: "Cuánto vale la vivienda",
    text: "El valor del metro cuadrado según las tasaciones, en España y en cada provincia, desde 1995.",
    caption: "Euros por metro cuadrado, en España",
    selector: '[aria-label^="Valor tasado de la vivienda libre en España"]',
    height: 290,
  },
  {
    // Sin cifras en el texto, como la de tráfico.
    file: "defunciones",
    path: "/defunciones",
    steps: [makeCard],
    title: "Defunciones por semana",
    text: "Cuántas personas mueren cada semana en España y en cada comunidad, con datos del INE.",
    caption: "Defunciones cada semana en España y, en gris, otros años",
    selector: '[aria-label^="Defunciones de cada semana en España"]',
    height: 290,
  },
  {
    // Sin cifras en el texto, como la de tráfico.
    file: "aceite",
    path: "/aceite",
    steps: [makeCard],
    title: "El aceite de oliva, en origen",
    text: "A cuánto se paga en la almazara cada semana, por categoría, con datos de la Comisión Europea.",
    caption: "Euros por kilo, desde 2004",
    selector: '[aria-label^="Precio en origen del aceite de oliva"]',
    height: 290,
  },
  {
    // Sin cifras en el texto, como la de tráfico.
    file: "banda-ancha",
    path: "/banda-ancha",
    steps: [makeCard],
    title: "De ADSL a fibra",
    text: "Las líneas de internet fijo de España, por tecnología y provincia, con datos de la CNMC.",
    caption: "Millones de líneas, desde 2007",
    selector: '[aria-label^="Líneas de internet fijo en España"]',
    height: 290,
  },
  {
    // Sin cifras en el texto, como la de tráfico.
    file: "incendios",
    path: "/incendios",
    steps: [makeCard],
    title: "Lo que han quemado los incendios",
    text: "Las hectáreas quemadas en España, frente a otros años, estimadas por satélite.",
    caption: `Hectáreas en ${burnedYear} (naranja) y de media (a trazos)`,
    selector: '[aria-label^="Hectáreas quemadas en España"]',
    height: 290,
  },
  {
    // Sin cifras en el texto, como la de tráfico.
    file: "padron",
    path: "/padron",
    steps: [makeCard],
    title: "Cuánta gente vive en tu municipio",
    text: "La población de cada municipio de España, año a año desde 1996, con datos del INE.",
    caption: "Habitantes de España",
    selector: '[aria-label^="Población de España"]',
    height: 290,
  },
  {
    // Sin cifras en el texto, como la de tráfico.
    file: "criminalidad",
    path: "/criminalidad",
    steps: [makeCard],
    title: "Delitos conocidos por provincia",
    text: "Cuántos hay por cada 1.000 habitantes y cómo leerlos, con datos del Ministerio del Interior.",
    caption: "Por 1.000 habitantes en España, los mismos meses de cada año",
    selector: '[aria-label^="Delitos conocidos por cada 1.000 habitantes en España"]',
    height: 290,
  },
  {
    file: "europa",
    path: "/europa",
    steps: [makeCard],
    title: "España y la Unión Europea",
    text: "Paro, inflación y PIB frente a la media de los Veintisiete.",
    caption: "Tasa de paro",
    selector: '[aria-label="Tasa de paro"]',
    height: 290,
  },
  {
    file: "elecciones",
    path: "/elecciones",
    steps: [makeCard],
    title: "Elecciones generales",
    text: "Los resultados oficiales, de 1996 a 2026.",
    caption: "Resultados oficiales en el BOE",
    selector: "main section:nth-of-type(2) ul",
    max: 8,
  },
  {
    file: "catalogo",
    path: "/catalogo",
    steps: [makeCard],
    title: "90.000 conjuntos de datos",
    text: "El catálogo público de datos.gob.es, en un buscador.",
    selector: "main form + ul",
  },
];

/** Cómo se comprueba cada tipo de miniatura, según el paso que la arma. */
const CHECKS = new Map([
  [trimMap, checkMap],
  [trimTeletext, checkTeletext],
  [makeCard, checkCard],
]);
// Una captura casi vacía pesa poco; la más ligera de las buenas, unos 30 KB.
const MIN_BYTES = 20_000;

const only = process.argv.slice(2);
const chosen = only.length ? THUMBNAILS.filter((t) => only.includes(t.file)) : THUMBNAILS;
if (!chosen.length) throw new Error(`No hay ninguna miniatura que se llame ${only.join(" ni ")}`);

const images = [];
const failures = [];
// El servidor y Chrome se cierran siempre, también si algo falla, para no dejar
// nada escuchando en el puerto 4188.
const server = await preview({ preview: { port: 4188, strictPort: true }, logLevel: "warn" });
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  for (const { file, path, steps, minBytes = MIN_BYTES, ...options } of chosen) {
    // Las tarjetas se hacen en pequeño y se amplían, para que se lean en un móvil.
    const scale = steps.includes(makeCard) ? 1.5 : 1;
    const page = await browser.newPage({
      viewport: { width: 1200 / scale, height: 630 / scale },
      deviceScaleFactor: scale,
      colorScheme: "light",
      reducedMotion: "reduce",
      locale: "es-ES",
      timezoneId: "Europe/Madrid",
    });
    // Nada de estadísticas, y sin depender de que llegue la previsión del tiempo.
    await page.route(/posthog/, (route) => route.abort());
    await page.route(/api\.open-meteo\.com/, (route) => {
      const places = new URL(route.request().url()).searchParams.get("latitude").split(",");
      route.fulfill({ json: places.map(() => ({ daily: { time: [date], precipitation_sum: [0] } })) });
    });

    try {
      await page.goto(`http://localhost:4188${path}`, { waitUntil: "networkidle" });
      // Hasta que la web no arranca se ve la copia estática, que luego desaparece.
      await page.waitForSelector(`#root:not([data-prerendered]) ${options.selector ?? "main h1"}`);
      for (const step of steps) await page.evaluate(step, { address: ADDRESS, ...options });
      await page.evaluate(() => document.fonts.ready);
      // Los gráficos se animan al cambiar de tamaño.
      await page.waitForTimeout(1500);
      const problems = [];
      for (const step of steps) {
        const check = CHECKS.get(step);
        if (check) problems.push(...(await page.evaluate(check, options)));
      }
      const image = await page.screenshot();
      if (image.length < minBytes) problems.push(`pesa ${Math.round(image.length / 1000)} KB, se esperaban al menos ${minBytes / 1000}`);
      if (problems.length) failures.push(`${file}: ${problems.join("; ")}`);
      else images.push([`${OUT}/${file}.png`, image]);
    } catch (error) {
      failures.push(`${file}: ${error.message.split("\n")[0]}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}

if (failures.length) {
  console.error(`No se ha guardado ninguna miniatura. Fallan:\n${failures.map((f) => `- ${f}`).join("\n")}`);
  process.exit(1);
}
for (const [file, image] of images) {
  await writeFile(file, image);
  console.log(file);
}
