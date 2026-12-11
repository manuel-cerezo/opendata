// Genera public/og/*.png, las imágenes que salen al compartir un enlace:
// capturas de la propia web (hay que compilarla antes), recortadas a 1200 × 630.
// Necesita Chrome. Uso: npm run miniaturas
import { readFile } from "node:fs/promises";
import { chromium } from "playwright-core";
import { preview } from "vite";

const ADDRESS = "opendata.manuelcerezo.com";
const OUT = "public/og";

const { date } = JSON.parse(await readFile("public/data/embalses.json", "utf8"));
const day = new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" }).format(new Date(date));
const bulletin = `Boletín del ${day}`;

/** El mapa de la portada: solo el mapa y su leyenda, con la dirección arriba. */
function trimMap({ address, title, text, footer }) {
  document.querySelector("footer").remove();
  document.querySelector("[role=group]").remove();
  document.querySelector("header nav").remove();
  document.querySelector("header button").parentElement.remove();
  const url = document.createElement("span");
  url.textContent = address;
  url.style.cssText = "margin-left:auto;font-size:20px;font-weight:500";
  document.querySelector("header > div").append(url);

  const legend = document.querySelector("[aria-live]");
  legend.style.cssText = "width:300px;min-height:0;padding:22px;font-size:21px;line-height:1.3";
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
}

/** Las demás secciones: el título a la izquierda y, a la derecha, un trozo de la página. */
function makeCard({ address, title, text, caption, selector, max, height }) {
  const visual = document.querySelector(selector);
  const brand = document.querySelector("header a");
  const card = document.createElement("div");
  card.style.cssText = "position:fixed;inset:0;z-index:99;background:var(--bg);display:flex;flex-direction:column";
  card.innerHTML = `
    <div style="display:flex;align-items:center;height:44px;padding:0 22px;border-bottom:1px solid var(--fg)">
      <span style="margin-left:auto;font-size:15px;font-weight:500">${address}</span>
    </div>
    <div style="flex:1;display:grid;grid-template-columns:270px 1fr;gap:34px;align-items:center;padding:0 30px;min-height:0">
      <div>
        <h1 style="font-size:43px;line-height:1.04">${title}</h1>
        <p style="margin-top:14px;font-size:18px;line-height:1.35;color:var(--muted)">${text}</p>
      </div>
      <div>${caption ? `<h3 style="font-size:20px;margin-bottom:10px">${caption}</h3>` : ""}</div>
    </div>`;
  card.firstElementChild.prepend(brand);
  if (max) [...visual.children].slice(max).forEach((el) => el.remove());
  if (height) visual.style.height = `${height}px`;
  visual.style.margin = "0";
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
    p.style.cssText = "position:absolute;left:64px;bottom:18px;color:#a8a8a8;font-size:30px";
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
      c === " " ? [] : `<rect x="${x * 6}" y="${y * 6}" width="5.4" height="5.4" fill="${c === "w" ? "#fff" : "#0ff"}"/>`,
    ),
  );
  text.style.cssText = "padding-top:14px;text-align:center";
  text.innerHTML = `<svg viewBox="0 0 144 84" style="display:block;width:400px;margin:0 auto 34px">${cells.join("")}</svg>
    <p style="color:#ff0">El tiempo de esta semana,</p><p style="color:#0ff">como en la tele de siempre</p>`;
}

const THUMBNAILS = [
  { file: "mapa", path: "/", steps: [trimMap], footer: bulletin },
  {
    file: "embalses",
    path: "/",
    steps: [trimMap],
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
    text: "Inflación, PIB, paro, población y vivienda, con datos del INE.",
    caption: "Inflación (IPC)",
    selector: '[aria-label="Inflación (IPC)"]',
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

const server = await preview({ preview: { port: 4188, strictPort: true }, logLevel: "warn" });
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const { file, path, steps, ...options } of THUMBNAILS) {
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

    await page.goto(`http://localhost:4188${path}`, { waitUntil: "networkidle" });
    // Hasta que la web no arranca se ve la copia estática, que luego desaparece.
    await page.waitForSelector(`#root:not([data-prerendered]) ${options.selector ?? "main h1"}`);
    for (const step of steps) await page.evaluate(step, { address: ADDRESS, ...options });
    await page.evaluate(() => document.fonts.ready);
    // Los gráficos se animan al cambiar de tamaño.
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/${file}.png` });
    await page.close();
    console.log(`${OUT}/${file}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
