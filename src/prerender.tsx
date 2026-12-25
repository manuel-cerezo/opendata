// Runs after the build (npm run prerender): writes the HTML of every page with
// its content, so that search engines and link previews don't have to run the
// app, and the sitemap.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { prerender } from "react-dom/static";
import { StaticRouterProvider, createStaticHandler, createStaticRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { FuelPrices } from "@/lib/api/carburantes";
import type { Electricity } from "@/lib/api/electricidad";
import type { ReservoirArchive, ReservoirSnapshot } from "@/lib/api/embalses";
import { FUEL_PATH } from "@/lib/carburantes";
import { ELECTRICITY_PATH } from "@/lib/electricidad";
import { EURIBOR_PATH } from "@/lib/hipotecas";
import type { Affiliates, RegisteredUnemployment, UnemploymentMap } from "@/lib/api/paro";
import { PARO_PATH } from "@/lib/paro";
import type { RoadDeaths } from "@/lib/api/trafico";
import { TRAFFIC_PATH } from "@/lib/trafico";
import type { HousingValues } from "@/lib/api/vivienda";
import { HOUSING_PATH } from "@/lib/vivienda";
import type { WeeklyDeaths } from "@/lib/api/defunciones";
import { DEATHS_PATH } from "@/lib/defunciones";
import type { OliveOilPrices } from "@/lib/api/aceite";
import { OIL_PATH, weekOf } from "@/lib/aceite";
import type { Broadband } from "@/lib/api/bandaAncha";
import { BROADBAND_PATH } from "@/lib/bandaAncha";
import type { BurnedArea } from "@/lib/api/incendios";
import type { KnownCrime } from "@/lib/api/criminalidad";
import { CRIME_PATH } from "@/lib/criminalidad";
import { FIRES_PATH } from "@/lib/incendios";
import type { Padron } from "@/lib/api/padron";
import { PADRON_PATH, provinceBySlug } from "@/lib/padron";
import { CIPAJ_FILE, CIPAJ_PATH, type CipajData } from "@/lib/cipaj";
import { FEED_PATH, FEED_TITLE, embalsesFeed } from "@/lib/embalsesFeed";
import { islandBySlug } from "@/lib/islands";
import { linkPreviews, type LinkPreview } from "@/lib/linkPreviews";
import { MAP_READY_ID } from "@/lib/mapLayers";
import { affiliatesQuery, airportsQuery, balearicReservesQuery, broadbandQuery, burnedAreaQuery, canaryWaterQuery, cheapestStationsQuery, cityReservoirsQuery, cipajQuery, granCanariaDamsQuery, earthquakesQuery, electricityQuery, fuelPricesQuery, groundwaterQuery, housingValuesQuery, hydroQuery, ineQuery, knownCrimeQuery, mortgageQuery, oliveOilQuery, padronProvinceQuery, padronQuery, rainYearQuery, registeredUnemploymentQuery, reservoirArchiveQuery, reservoirShapesQuery, reservoirsQuery, riverFlowQuery, roadDeathsQuery, scarcityQuery, tenerifeWorksQuery, unemploymentMapQuery, weeklyDeathsQuery, weeklyRainQuery, weeklyTemperatureQuery } from "@/lib/queries";
import { SITE_URL, sitemap, structuredData, type PageData } from "@/lib/seo";
import { DocumentMetaContext, fullTitle, type DocumentMeta } from "@/lib/useDocumentMeta";
import { routes } from "@/routes";

const readJson = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const template = readFileSync("dist/index.html", "utf8");
const snapshot: ReservoirSnapshot = readJson("public/data/embalses.json");

/** What the structured data of some pages describes. */
const archive: ReservoirArchive = readJson("public/data/embalses-historico.json");
const pageData: PageData = {
  archiveStart: archive.dates[0],
  airports: readJson("public/data/aeropuertos.json"),
  earthquakes: readJson("public/data/terremotos.json"),
  ine: readJson("public/data/indicadores.json"),
  mortgage: readJson("public/data/hipotecas.json"),
  balearic: readJson("public/data/baleares.json"),
  tenerife: readJson("public/data/captaciones-tenerife.json"),
  cities: readJson("public/data/ceuta-melilla.json"),
  granCanaria: readJson("public/data/presas-gran-canaria.json"),
  cipaj: readJson("public/data/cipaj.json") as CipajData,
  fuel: readJson("public/data/carburantes.json") as FuelPrices,
  electricity: readJson("public/data/electricidad.json") as Electricity,
  unemployment: {
    registered: readJson("public/data/paro-registrado.json") as RegisteredUnemployment,
    rates: readJson("public/data/paro-provincias.json") as UnemploymentMap,
    affiliates: readJson("public/data/afiliados.json") as Affiliates,
  },
  roadDeaths: readJson("public/data/trafico.json") as RoadDeaths,
  housing: readJson("public/data/vivienda.json") as HousingValues,
  deaths: readJson("public/data/defunciones.json") as WeeklyDeaths,
  oliveOil: readJson("public/data/aceite.json") as OliveOilPrices,
  broadband: readJson("public/data/banda-ancha.json") as Broadband,
  burnedArea: readJson("public/data/incendios.json") as BurnedArea,
  padron: readJson("public/data/padron.json") as Padron,
  knownCrime: readJson("public/data/criminalidad.json") as KnownCrime,
};

const queryClient = new QueryClient();
queryClient.setQueryData(reservoirsQuery.queryKey, snapshot);
queryClient.setQueryData(ineQuery.queryKey, pageData.ine);
queryClient.setQueryData(mortgageQuery.queryKey, pageData.mortgage);
// For the record of the week; the charts stay out anyway.
queryClient.setQueryData(reservoirArchiveQuery.queryKey, archive);
queryClient.setQueryData(hydroQuery.queryKey, readJson("public/data/hidraulica.json"));
queryClient.setQueryData(rainYearQuery.queryKey, readJson("public/data/lluvia-acumulada.json"));
queryClient.setQueryData(groundwaterQuery.queryKey, readJson("public/data/subterraneas.json"));
queryClient.setQueryData(scarcityQuery.queryKey, readJson("public/data/escasez.json"));
queryClient.setQueryData(balearicReservesQuery.queryKey, pageData.balearic);
queryClient.setQueryData(tenerifeWorksQuery.queryKey, pageData.tenerife);
// The desalinated and reclaimed water of the Canary Islands, in their pages (OD-45).
queryClient.setQueryData(canaryWaterQuery.queryKey, readJson("public/data/agua-canarias.json"));
queryClient.setQueryData(cityReservoirsQuery.queryKey, pageData.cities);
queryClient.setQueryData(granCanariaDamsQuery.queryKey, pageData.granCanaria);
// The layers of the map in the home page, and the table of the airports, hidden there.
queryClient.setQueryData(airportsQuery.queryKey, pageData.airports);
queryClient.setQueryData(unemploymentMapQuery.queryKey, pageData.unemployment!.rates);
queryClient.setQueryData(registeredUnemploymentQuery.queryKey, pageData.unemployment!.registered);
queryClient.setQueryData(affiliatesQuery.queryKey, pageData.unemployment!.affiliates);
// The dead on the roads, in their page (OD-61).
queryClient.setQueryData(roadDeathsQuery.queryKey, pageData.roadDeaths);
// The appraised value of housing, in its page (OD-65).
queryClient.setQueryData(housingValuesQuery.queryKey, pageData.housing);
// The deaths of each week, in their page (OD-54).
queryClient.setQueryData(weeklyDeathsQuery.queryKey, pageData.deaths);
// The price of olive oil at the mill, in its page (OD-64).
queryClient.setQueryData(oliveOilQuery.queryKey, pageData.oliveOil);
// The lines of fixed broadband, in their page (OD-66).
queryClient.setQueryData(broadbandQuery.queryKey, pageData.broadband);
// The area burned in Spain, in its page (OD-58).
queryClient.setQueryData(burnedAreaQuery.queryKey, pageData.burnedArea);
// The padrón and the municipalities of each province, in their pages (OD-80).
queryClient.setQueryData(padronQuery.queryKey, pageData.padron);
for (const code of Object.keys(pageData.padron!.provinces)) {
  queryClient.setQueryData(padronProvinceQuery(code).queryKey, readJson(`public/data/padron/${code}.json`));
}
// The offences known to the police, in their page (OD-62).
queryClient.setQueryData(knownCrimeQuery.queryKey, pageData.knownCrime);
queryClient.setQueryData(weeklyRainQuery.queryKey, readJson("public/data/lluvia.json"));
queryClient.setQueryData(weeklyTemperatureQuery.queryKey, readJson("public/data/temperatura.json"));
queryClient.setQueryData(riverFlowQuery.queryKey, readJson("public/data/rios.json"));
// Los terremotos cambian cada pocos minutos: el HTML lleva la última instantánea y la app los pide en directo.
queryClient.setQueryData(earthquakesQuery.queryKey, readJson("public/data/terremotos.json"));
// The ads of the CIPAJ, in the only record of the catalogue with a page of its own.
queryClient.setQueryData(cipajQuery.queryKey, pageData.cipaj);
// The prices of petrol and diesel, with the cheapest stations of each province, in their pages and on the map.
queryClient.setQueryData(fuelPricesQuery.queryKey, pageData.fuel);
queryClient.setQueryData(cheapestStationsQuery.queryKey, readJson("public/data/carburantes-gasolineras.json"));
// The electricity of each source and the demand, week by week (OD-47).
queryClient.setQueryData(electricityQuery.queryKey, pageData.electricity);
// The outline of each reservoir, in its page.
queryClient.setQueryData(reservoirShapesQuery.queryKey, readJson("public/data/siluetas.json"));

const handler = createStaticHandler(routes);

async function render(url: string): Promise<{ body: string; meta: DocumentMeta }> {
  const context = await handler.query(new Request(url));
  if (context instanceof Response) throw new Error(`${url} redirige`);
  let meta: DocumentMeta | undefined;
  const { prelude } = await prerender(
    <DocumentMetaContext value={(value) => (meta = value)}>
      <QueryClientProvider client={queryClient}>
        <StaticRouterProvider router={createStaticRouter(handler.dataRoutes, context)} context={context} hydrate={false} />
      </QueryClientProvider>
    </DocumentMetaContext>,
    {
      // Everything in place, instead of at the end and moved by a script.
      progressiveChunkSize: Infinity,
      // The charts only work in a browser: their Suspense leaves the gap.
      onError: () => {},
    },
  );
  const body = await new Response(prelude).text();
  if (!meta || !body.includes("<h1")) throw new Error(`${url} ha salido vacía`);
  return { body, meta };
}

const escapeHtml = (text: string) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function replace(html: string, pattern: RegExp, value: string): string {
  if (!pattern.test(html)) throw new Error(`A index.html le falta ${pattern}`);
  return html.replace(pattern, (_, start) => start + value);
}

const content = (attribute: string) => new RegExp(`(<meta\\s+${attribute}\\s+content=")[^"]*`);

/** The teletext switches on with an animation, which would be seen twice. */
const isBlank = (path: string) => path.startsWith("embalses/teletexto");

/** The page 200 of the teletext is its front page: one address for both. */
const canonicalPath = (path: string) => (path === "embalses/teletexto/200" ? "embalses/teletexto" : path);

/** The pages of unemployment: of Spain and of each province (OD-49). */
const isParo = (path: string) => path === PARO_PATH.slice(1) || path.startsWith(`${PARO_PATH.slice(1)}/`);

/** The pages of the padrón: of Spain and of each province (OD-80). */
const isPadron = (path: string) => path === PADRON_PATH.slice(1) || path.startsWith(`${PADRON_PATH.slice(1)}/`);

/** File of public/data that the page shows, so that it arrives sooner. */
function dataFile(path: string): string | null {
  if (path === "" || path.startsWith("embalses")) return "embalses";
  if (path === CIPAJ_PATH) return "cipaj";
  if (path === EURIBOR_PATH.slice(1)) return "hipotecas";
  if (path === FUEL_PATH.slice(1) || path.startsWith(`${FUEL_PATH.slice(1)}/`)) return "carburantes";
  if (path === ELECTRICITY_PATH.slice(1)) return "electricidad";
  if (isParo(path)) return "paro-registrado";
  if (path === TRAFFIC_PATH.slice(1)) return "trafico";
  if (path === HOUSING_PATH.slice(1)) return "vivienda";
  if (path === DEATHS_PATH.slice(1)) return "defunciones";
  if (path === OIL_PATH.slice(1)) return "aceite";
  if (path === BROADBAND_PATH.slice(1)) return "banda-ancha";
  if (path === FIRES_PATH.slice(1)) return "incendios";
  if (isPadron(path)) return "padron";
  if (path === CRIME_PATH.slice(1)) return "criminalidad";
  return path === "indicadores" ? "indicadores" : null;
}

async function pageHtml({ path, preview }: { path: string; preview?: LinkPreview }): Promise<string> {
  const url = `${SITE_URL}/${path}`;
  let html = template;
  let title = preview && fullTitle(preview.title);
  let description = preview?.description;
  if (!isBlank(path)) {
    const { body, meta } = await render(url);
    ({ title, description } = meta);
    html = replace(html, /(<div id="root")><\/div>/, ` data-prerendered>${body}</div>`);
  }
  if (!title || !description) throw new Error(`${url} no tiene título`);
  html = replace(html, /(<title>)[^<]*/, escapeHtml(title));
  html = replace(html, content('name="description"'), escapeHtml(description));
  if (preview) {
    html = replace(html, content('property="og:title"'), escapeHtml(preview.title));
    html = replace(html, content('property="og:description"'), escapeHtml(preview.description));
    html = replace(html, content('property="og:image"'), `${SITE_URL}/og/${preview.image}`);
  }

  const canonical = `${SITE_URL}/${canonicalPath(path)}`;
  const head = [`<link rel="canonical" href="${canonical}" />`, `<meta property="og:url" content="${canonical}" />`];
  // The HTML of the map is long and arrives in pieces: no paint with half of it (see HomePage).
  if (path === "") head.push(`<link rel="expect" href="#${MAP_READY_ID}" blocking="render" />`);
  const data = dataFile(path);
  if (data) head.push(`<link rel="preload" href="/data/${data}.json" as="fetch" crossorigin />`);
  if (data === "embalses") {
    head.push(`<link rel="alternate" type="application/rss+xml" title="${escapeHtml(FEED_TITLE)}" href="${SITE_URL}${FEED_PATH}" />`);
  }
  // The record of the week needs the archive too (see routes.tsx).
  if (path === "embalses" || (path.startsWith("embalses/cuenca/") && !islandBySlug(path.split("/")[2]))) {
    head.push(`<link rel="preload" href="/data/embalses-historico.json" as="fetch" crossorigin />`);
  }
  // The scarcity too (see WaterScarcity), in the islands as well: Ceuta and Melilla have it.
  if (path === "embalses" || path.startsWith("embalses/cuenca/")) {
    head.push(`<link rel="preload" href="/data/escasez.json" as="fetch" crossorigin />`);
  }
  // And the reservoirs of Ceuta and Melilla (see routes.tsx).
  if (path === "embalses" || path === "embalses/cuenca/ceuta" || path === "embalses/cuenca/melilla") {
    head.push(`<link rel="preload" href="/data/ceuta-melilla.json" as="fetch" crossorigin />`);
  }
  // And the dams of Gran Canaria.
  if (path === "embalses" || path === "embalses/cuenca/gran-canaria") {
    head.push(`<link rel="preload" href="/data/presas-gran-canaria.json" as="fetch" crossorigin />`);
  }
  // The Indicators wait for the mortgages too (see routes.tsx).
  if (path === "indicadores") head.push(`<link rel="preload" href="/data/hipotecas.json" as="fetch" crossorigin />`);
  // The page of a province waits for its cheapest stations too (see routes.tsx).
  if (path.startsWith(`${FUEL_PATH.slice(1)}/`)) {
    head.push(`<link rel="preload" href="/data/carburantes-gasolineras.json" as="fetch" crossorigin />`);
  }
  // The pages of unemployment wait for the rate of the EPA and the affiliates too (see routes.tsx).
  if (isParo(path)) {
    head.push(`<link rel="preload" href="/data/paro-provincias.json" as="fetch" crossorigin />`);
    head.push(`<link rel="preload" href="/data/afiliados.json" as="fetch" crossorigin />`);
  }
  // The page of a province waits for its municipalities too (see routes.tsx).
  const padronProvince = isPadron(path) && provinceBySlug(path.split("/")[1]);
  if (padronProvince) head.push(`<link rel="preload" href="/data/padron/${padronProvince.code}.json" as="fetch" crossorigin />`);
  // The page of a reservoir waits for its outline before the app replaces it (see routes.tsx).
  if (/^embalses\/[^/]+$/.test(path) && !isBlank(path)) {
    head.push(`<link rel="preload" href="/data/siluetas.json" as="fetch" crossorigin />`);
  }
  for (const item of structuredData(path, snapshot, pageData)) {
    // The escape keeps the text from closing the script.
    head.push(`<script type="application/ld+json">${JSON.stringify(item).replace(/</g, "\\u003c")}</script>`);
  }
  return html.replace("</head>", () => `  ${head.join("\n    ")}\n  </head>`);
}

/**
 * Where the HTML of a page goes. The records of the catalogue are served with
 * shell.html (public/_redirects), so the one of the CIPAJ goes elsewhere and
 * _redirects serves it before them.
 */
const fileOf = (path: string) => (path === CIPAJ_PATH ? CIPAJ_FILE : path);

function write(file: string, text: string) {
  mkdirSync(dirname(`dist/${file}`), { recursive: true });
  writeFileSync(`dist/${file}`, text);
}

// Not at the top level: the chunks of the pages import this file, so they would
// wait for it while it waits for them.
async function main() {
  const previews = linkPreviews(snapshot, pageData.fuel, pageData.mortgage, pageData.electricity, pageData.unemployment, pageData.roadDeaths, pageData.housing, pageData.deaths, pageData.oliveOil, pageData.broadband, pageData.burnedArea, pageData.padron, pageData.knownCrime);
  write("index.html", await pageHtml({ path: "" }));
  for (const preview of previews) write(`${fileOf(preview.path)}.html`, await pageHtml({ path: preview.path, preview }));
  write("404.html", template);
  write("shell.html", template);
  // The home page also draws the passengers of the airports, the recent earthquakes and the fuel prices.
  const home = [snapshot.date, pageData.airports!.updated, pageData.earthquakes!.updated.slice(0, 10), pageData.fuel!.date]
    .sort()
    .at(-1)!;
  // The prices of petrol and diesel change every day.
  const fuelDates = Object.fromEntries(
    previews.filter((p) => p.path === FUEL_PATH.slice(1) || p.path.startsWith(`${FUEL_PATH.slice(1)}/`)).map((p) => [p.path, pageData.fuel!.date]),
  );
  // The unemployment, when the SEPE or the Social Security update their files.
  const paroUpdated = [pageData.unemployment!.registered.updated, pageData.unemployment!.affiliates!.updated].sort().at(-1)!;
  const paroDates = Object.fromEntries(previews.filter((p) => isParo(p.path)).map((p) => [p.path, paroUpdated]));
  const padronDates = Object.fromEntries(previews.filter((p) => isPadron(p.path)).map((p) => [p.path, pageData.padron!.updated]));
  write(
    "sitemap.xml",
    sitemap(["", ...previews.map((p) => p.path)], snapshot.date, {
      ...fuelDates,
      "": home,
      [CIPAJ_PATH]: pageData.cipaj!.checked,
      [ELECTRICITY_PATH.slice(1)]: pageData.electricity!.updated,
      ...paroDates,
      ...padronDates,
      [TRAFFIC_PATH.slice(1)]: pageData.roadDeaths!.until,
      [HOUSING_PATH.slice(1)]: pageData.housing!.updated,
      [DEATHS_PATH.slice(1)]: pageData.deaths!.updated,
      [OIL_PATH.slice(1)]: weekOf(pageData.oliveOil!.weeks.at(-1)!).end,
      [BROADBAND_PATH.slice(1)]: pageData.broadband!.updated.months,
      [FIRES_PATH.slice(1)]: pageData.burnedArea!.until,
      [CRIME_PATH.slice(1)]: pageData.knownCrime!.updated,
    }),
  );
  write(FEED_PATH.slice(1), embalsesFeed(archive, snapshot, { siteUrl: SITE_URL }));
  console.log(`${previews.length + 1} páginas prerenderizadas`);
  // Queries leave timers behind.
  process.exit();
}

main();
