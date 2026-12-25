import { Suspense, type ComponentType } from "react";
import type { QueryClient } from "@tanstack/react-query";
import { type RouteObject } from "react-router-dom";
import { Layout } from "@/components/layout/Layout";
import { RouteError } from "@/components/RouteError";
import { Spinner } from "@/components/ui/States";
import { lazyWithReload } from "@/lib/lazyWithReload";
import { CIPAJ_FILE, CIPAJ_PATH } from "@/lib/cipaj";
import { layerOf, prefetchLayer } from "@/lib/mapLayers";
import { provinceBySlug, provinceOf } from "@/lib/padron";
import { affiliatesQuery, balearicReservesQuery, broadbandQuery, burnedAreaQuery, canaryWaterQuery, cheapestStationsQuery, cityReservoirsQuery, cipajQuery, granCanariaDamsQuery, electricityQuery, fuelPricesQuery, groundwaterQuery, housingValuesQuery, hydroQuery, ineQuery, knownCrimeQuery, mortgageQuery, oliveOilQuery, padronProvinceQuery, padronQuery, rainYearQuery, registeredUnemploymentQuery, reservoirArchiveQuery, reservoirShapesQuery, reservoirsQuery, roadDeathsQuery, scarcityQuery, tenerifeWorksQuery, unemploymentMapQuery, weeklyDeathsQuery, weeklyTemperatureQuery } from "@/lib/queries";

/** What main.tsx needs before replacing a prerendered page. */
export interface PageHandle {
  loadPage: () => Promise<unknown>;
  loadData?: (client: QueryClient) => Promise<unknown>;
}

// Route-level code splitting keeps each page (and its data deps) in its own
// chunk. lazyWithReload recovers from stale chunks after a new deploy.
function page(factory: () => Promise<{ default: ComponentType }>, loadData?: PageHandle["loadData"]) {
  const { Page, load } = lazyWithReload(factory);
  return {
    element: (
      <Suspense fallback={<Spinner />}>
        <Page />
      </Suspense>
    ),
    handle: { loadPage: load, loadData } satisfies PageHandle,
  };
}

const reservoirs = (client: QueryClient) => client.prefetchQuery(reservoirsQuery);
/** The temperature of the week (OD-50), in the HTML of the basins, the islands and the provinces. */
const temperature = (client: QueryClient) => client.prefetchQuery(weeklyTemperatureQuery);
const reservoirsAndTemperature = (client: QueryClient) => Promise.all([reservoirs(client), temperature(client)]);
// The map of the prerendered page, with the layer of ?capa= in place: the app draws it with its file.
const homeData = (client: QueryClient) =>
  Promise.all([reservoirs(client), prefetchLayer[layerOf(new URLSearchParams(window.location.search).get("capa"))](client)]);
// The outline of the reservoir is in the prerendered page too (see ReservoirOutline).
const reservoirAndShapes = (client: QueryClient) => Promise.all([reservoirs(client), client.prefetchQuery(reservoirShapesQuery)]);
// The record of the week (see WaterHistory) is in the prerendered HTML: keep it until it can be drawn again.
const reservoirsAndArchive = (client: QueryClient) =>
  Promise.all([reservoirs(client), client.prefetchQuery(reservoirArchiveQuery)]);
/** The page of all the reservoirs also shows the electricity they produce. */
const reservoirsArchiveAndHydro = (client: QueryClient) =>
  Promise.all([reservoirsAndArchive(client), client.prefetchQuery(hydroQuery)]);
/** The Euríbor and the mortgages (OD-51), in the HTML of /euribor and of the Indicators. */
const mortgage = (client: QueryClient) => client.prefetchQuery(mortgageQuery);
const ineAndMortgage = (client: QueryClient) => Promise.all([client.prefetchQuery(ineQuery), mortgage(client)]);
/** The ads of the CIPAJ, in the prerendered HTML of their page. */
const cipaj = (client: QueryClient) => client.prefetchQuery(cipajQuery);
/** The rain since October (see RainSinceOctober) is in the prerendered HTML too. */
const rainYear = (client: QueryClient) => client.prefetchQuery(rainYearQuery);
const reservoirsArchiveHydroAndRain = (client: QueryClient) =>
  Promise.all([reservoirsArchiveAndHydro(client), rainYear(client)]);
/** The scarcity of the last drought report (see WaterScarcity), in the HTML of Embalses, each basin, Ceuta and Melilla. */
const scarcity = (client: QueryClient) => client.prefetchQuery(scarcityQuery);
const reservoirsArchiveRainAndScarcity = (client: QueryClient) =>
  Promise.all([reservoirsAndArchive(client), rainYear(client), scarcity(client)]);
/** The reservoirs of Ceuta and Melilla (see CityReservoirs), in their pages and in the list of islands. */
const cityReservoirs = (client: QueryClient) => client.prefetchQuery(cityReservoirsQuery);
/** The dams of Gran Canaria (see GranCanariaDams), in its page and in the list of islands. */
const granCanariaDams = (client: QueryClient) => client.prefetchQuery(granCanariaDamsQuery);
// Keep the Balearic section in place when replacing its prerendered HTML.
// The works of Tenerife carry some 1,800 points: only for its own page.
const basinAndIslandData = (client: QueryClient) =>
  Promise.all([
    reservoirsArchiveRainAndScarcity(client),
    temperature(client),
    client.prefetchQuery(balearicReservesQuery),
    window.location.pathname === "/embalses/cuenca/tenerife" && client.prefetchQuery(tenerifeWorksQuery),
    // Its tables (see CanaryWaterSupply and AquiferLevels), in the HTML of the seven islands (OD-45, OD-44).
    /^\/embalses\/cuenca\/(lanzarote|fuerteventura|gran-canaria|tenerife|la-gomera|la-palma|el-hierro)$/.test(window.location.pathname) &&
      client.prefetchQuery(canaryWaterQuery),
    /^\/embalses\/cuenca\/(ceuta|melilla)$/.test(window.location.pathname) && cityReservoirs(client),
    window.location.pathname === "/embalses/cuenca/gran-canaria" && granCanariaDams(client),
  ]);
/** The prices of the day, in the prerendered HTML of the fuel pages; and the cheapest stations, in a province. */
const fuelPrices = (client: QueryClient) => client.prefetchQuery(fuelPricesQuery);
const fuelProvince = (client: QueryClient) =>
  Promise.all([fuelPrices(client), client.prefetchQuery(cheapestStationsQuery), temperature(client)]);
/** The electricity of each source, in the prerendered HTML of its page (OD-47). */
const electricity = (client: QueryClient) => client.prefetchQuery(electricityQuery);
/**
 * The registered unemployment of every month, the rate of the EPA (OD-49) and the affiliates to
 * the Social Security (OD-55), in the HTML of the pages of unemployment.
 */
const unemployment = (client: QueryClient) =>
  Promise.all([client.prefetchQuery(registeredUnemploymentQuery), client.prefetchQuery(unemploymentMapQuery), client.prefetchQuery(affiliatesQuery)]);
const unemploymentProvince = (client: QueryClient) => Promise.all([unemployment(client), temperature(client)]);
/** The dead on the roads, Spain and each province, in the prerendered HTML of its page (OD-61). */
const roadDeaths = (client: QueryClient) => client.prefetchQuery(roadDeathsQuery);
/** The appraised value of housing, in the prerendered HTML of its page (OD-65). */
const housing = (client: QueryClient) => client.prefetchQuery(housingValuesQuery);
/** The deaths of each week, in the prerendered HTML of their page (OD-54). */
const deaths = (client: QueryClient) => client.prefetchQuery(weeklyDeathsQuery);
/** The price of olive oil, in the prerendered HTML of its page (OD-64). */
const oliveOil = (client: QueryClient) => client.prefetchQuery(oliveOilQuery);
/** The lines of fixed broadband, in the prerendered HTML of their page (OD-66). */
const broadband = (client: QueryClient) => client.prefetchQuery(broadbandQuery);
/** The area burned in Spain, in the prerendered HTML of its page (OD-58). */
const burnedArea = (client: QueryClient) => client.prefetchQuery(burnedAreaQuery);
/** The padrón, in the prerendered HTML of its page, and the municipalities of the one in `?m=` (OD-80). */
const padron = (client: QueryClient) => {
  const province = provinceOf(new URLSearchParams(window.location.search).get("m") ?? "");
  return Promise.all([client.prefetchQuery(padronQuery), province && client.prefetchQuery(padronProvinceQuery(province.code))]);
};
/** And the municipalities of a province, in the HTML of its page. */
const padronProvince = (client: QueryClient) => {
  const province = provinceBySlug(window.location.pathname.split("/")[2]);
  return Promise.all([client.prefetchQuery(padronQuery), temperature(client), province && client.prefetchQuery(padronProvinceQuery(province.code))]);
};
/** The offences known to the police, in the prerendered HTML of their page (OD-62). */
const knownCrime = (client: QueryClient) => client.prefetchQuery(knownCrimeQuery);
/** And the state of the aquifers and the scarcity. */
const reservoirsArchiveHydroRainAquifersAndScarcity = (client: QueryClient) =>
  Promise.all([reservoirsArchiveHydroAndRain(client), client.prefetchQuery(groundwaterQuery), scarcity(client), cityReservoirs(client), granCanariaDams(client)]);

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, ...page(() => import("@/pages/HomePage"), homeData) },
      { path: "embalses", ...page(() => import("@/pages/EmbalsesPage"), reservoirsArchiveHydroRainAquifersAndScarcity) },
      { path: "embalses/cuenca/:slug", ...page(() => import("@/pages/CuencaPage"), basinAndIslandData) },
      { path: "embalses/provincia/:slug", ...page(() => import("@/pages/ProvinciaPage"), reservoirsAndTemperature) },
      { path: "embalses/:slug", ...page(() => import("@/pages/EmbalsePage"), reservoirAndShapes) },
      { path: "carburantes", ...page(() => import("@/pages/CarburantesPage"), fuelPrices) },
      { path: "carburantes/:slug", ...page(() => import("@/pages/CarburantesProvinciaPage"), fuelProvince) },
      { path: "electricidad", ...page(() => import("@/pages/ElectricidadPage"), electricity) },
      { path: "paro", ...page(() => import("@/pages/ParoPage"), unemployment) },
      { path: "paro/:slug", ...page(() => import("@/pages/ParoProvinciaPage"), unemploymentProvince) },
      { path: "trafico", ...page(() => import("@/pages/TraficoPage"), roadDeaths) },
      { path: "vivienda", ...page(() => import("@/pages/ViviendaPage"), housing) },
      { path: "defunciones", ...page(() => import("@/pages/DefuncionesPage"), deaths) },
      { path: "aceite", ...page(() => import("@/pages/AceitePage"), oliveOil) },
      { path: "banda-ancha", ...page(() => import("@/pages/BandaAnchaPage"), broadband) },
      { path: "incendios", ...page(() => import("@/pages/IncendiosPage"), burnedArea) },
      { path: "padron", ...page(() => import("@/pages/PadronPage"), padron) },
      { path: "padron/:slug", ...page(() => import("@/pages/PadronProvinciaPage"), padronProvince) },
      { path: "criminalidad", ...page(() => import("@/pages/CriminalidadPage"), knownCrime) },
      { path: "elecciones", ...page(() => import("@/pages/EleccionesPage")) },
      { path: "privacidad", ...page(() => import("@/pages/PrivacyPage")) },
      { path: "catalogo", ...page(() => import("@/pages/CatalogoPage")) },
      { path: "mcp", ...page(() => import("@/pages/McpPage")) },
      { path: "datos-gob-es", ...page(() => import("@/pages/DataGobPage")) },
      { path: "indicadores", ...page(() => import("@/pages/IndicadoresPage"), ineAndMortgage) },
      { path: "euribor", ...page(() => import("@/pages/EuriborPage"), mortgage) },
      { path: "europa", ...page(() => import("@/pages/EuropaPage")) },
      { path: "datasets", ...page(() => import("@/pages/DatasetsPage")) },
      // The only record of the catalogue with a page of its own (OD-77), before the rest.
      // CIPAJ_FILE is the address public/_redirects serves it from: the same page.
      { path: CIPAJ_PATH, ...page(() => import("@/pages/CipajPage"), cipaj) },
      { path: CIPAJ_FILE, ...page(() => import("@/pages/CipajPage"), cipaj) },
      { path: "datasets/:id", ...page(() => import("@/pages/DatasetDetailPage")) },
      { path: "*", ...page(() => import("@/pages/NotFoundPage")) },
    ],
  },
  // Full screen: outside the layout.
  {
    path: "embalses/teletexto/:page?",
    ...page(() => import("@/pages/TeletextoPage")),
    errorElement: <RouteError />,
  },
];
