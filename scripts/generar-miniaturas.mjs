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

/** Deja la pantalla del teletexto sin botones, con la dirección en vez del reloj. */
function trimTeletext({ address, footer }) {
  const main = document.querySelector("main");
  main.style.cssText = "max-width:none;width:100%;padding:34px 64px;animation:none";
  const screen = main.firstElementChild;
  const [header, banner, body, ...rest] = screen.children;
  rest.forEach((el) => el.remove());

  screen.style.fontSize = "38px";
  header.children[2].remove();
  header.lastElementChild.textContent = address;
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
  { file: "teletexto", path: "/embalses/teletexto", steps: [trimFront, trimTeletext], footer: bulletin },
  { file: "teletexto-llenos", path: "/embalses/teletexto/221", steps: [trimRanking, trimTeletext], footer: bulletin },
  { file: "teletexto-vacios", path: "/embalses/teletexto/222", steps: [trimRanking, trimTeletext], footer: bulletin },
  { file: "teletexto-lluvia", path: "/embalses/teletexto/888", steps: [drawWeather, trimTeletext] },
];

const server = await preview({ preview: { port: 4188, strictPort: true }, logLevel: "warn" });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 630 },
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

  for (const { file, path, steps, footer } of THUMBNAILS) {
    await page.goto(`http://localhost:4188${path}`, { waitUntil: "networkidle" });
    await page.waitForSelector("main h1");
    await page.evaluate(() => document.fonts.ready);
    for (const step of steps) await page.evaluate(step, { address: ADDRESS, footer });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `${OUT}/${file}.png` });
    console.log(`${OUT}/${file}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
