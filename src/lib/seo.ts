import { EURO_INDICATORS } from "@/constants/euroIndicators";
import { INE_INDICATORS } from "@/constants/ineIndicators";
import type { AirportPassengers } from "./api/aeropuertos";
import type { ReservoirSnapshot } from "./api/embalses";
import type { EarthquakeData } from "./api/terremotos";
import type { IneSeries } from "./api/ine";
import { basinChanges, basinPath, groupByBasin, ofBasin, type Basin } from "./embalses";
import { basinDescription, reservoirDatasetName, reservoirDescription, reservoirLabel } from "./embalsesSeo";
import { ISLAND_ZONES, islandPath, islandTitle } from "./islands";
import type { IslandData } from "./islandSeo";
import { indicatorsDescription } from "./pagesSeo";

export const SITE_URL = "https://opendata.manuelcerezo.com";

/** The weekly bulletin every figure comes from. */
const BOLETIN =
  "https://www.miteco.gob.es/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico.html";

const CREATOR = {
  "@type": "Organization",
  name: "Ministerio para la Transición Ecológica y el Reto Demográfico",
  url: "https://www.miteco.gob.es/",
};

const INE = { "@type": "Organization", name: "Instituto Nacional de Estadística", url: "https://www.ine.es/" };
const EUROSTAT = { "@type": "Organization", name: "Eurostat", url: "https://ec.europa.eu/eurostat" };
const IGN = { "@type": "Organization", name: "Instituto Geográfico Nacional", url: "https://www.ign.es/" };
const CC_BY = "https://creativecommons.org/licenses/by/4.0/";

const download = (file: string) => ({
  "@type": "DataDownload",
  encodingFormat: file.endsWith(".csv") ? "text/csv" : "application/json",
  contentUrl: `${SITE_URL}/data/${file}`,
});

/** The bulletin's files in JSON and CSV, plus the series since 1988. */
const distributions = () =>
  ["embalses.json", "embalses.csv", "embalses-historico.json", "embalses-historico.csv"].map(download);

interface Crumb {
  name: string;
  /** Without the leading slash. */
  path: string;
}

const breadcrumb = (crumbs: Crumb[]) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map(({ name, path }, i) => ({
    "@type": "ListItem",
    position: i + 1,
    name,
    item: `${SITE_URL}/${path}`,
  })),
});

const dataset = ({ date, history }: ReservoirSnapshot) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Nivel de los embalses de España",
  description:
    "Agua embalsada y capacidad, en hm³, de cada embalse peninsular de más de 5 hm³, con su variación semanal, el dato de hace un año y la media de los últimos diez. Se actualiza cada semana con el boletín hidrológico del Ministerio.",
  url: `${SITE_URL}/embalses`,
  keywords: ["embalses", "pantanos", "agua embalsada", "sequía", "cuencas hidrográficas", "España"],
  inLanguage: "es",
  isAccessibleForFree: true,
  dateModified: date,
  temporalCoverage: `${history[0][0]}/${date}`,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: CREATOR,
  isBasedOn: BOLETIN,
  distribution: {
    "@type": "DataDownload",
    encodingFormat: "application/json",
    contentUrl: `${SITE_URL}/data/embalses.json`,
  },
});

/** The Dataset of a basin page, next to its breadcrumbs. */
const basinDataset = (basin: Basin, { date, history }: ReservoirSnapshot) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: `Nivel de los embalses ${ofBasin(basin.name)}`,
  description: basinDescription({ ...basin, ...basinChanges(basin), date }),
  url: `${SITE_URL}${basinPath(basin.name)}`,
  keywords: ["embalses", "pantanos", "agua embalsada", "reserva hídrica", basin.name, "España"],
  inLanguage: "es",
  isAccessibleForFree: true,
  dateModified: date,
  temporalCoverage: `${history[0][0]}/${date}`,
  spatialCoverage: { "@type": "Place", name: basin.name },
  creator: CREATOR,
  isBasedOn: BOLETIN,
  distribution: distributions(),
});

/** The Dataset of a reservoir page, with where it is, next to its breadcrumbs. */
const reservoirDataset = (r: ReservoirSnapshot["reservoirs"][number], { date, history }: ReservoirSnapshot) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: reservoirDatasetName(r.name),
  description: reservoirDescription(r, date),
  url: `${SITE_URL}/embalses/${r.slug}`,
  keywords: ["embalse", "pantano", "nivel del agua", r.name, r.basin, "España"],
  inLanguage: "es",
  isAccessibleForFree: true,
  dateModified: date,
  temporalCoverage: `${history[0][0]}/${date}`,
  spatialCoverage: {
    "@type": "Place",
    name: reservoirLabel(r.name),
    geo: { "@type": "GeoCoordinates", latitude: r.lat, longitude: r.lon },
  },
  creator: CREATOR,
  isBasedOn: BOLETIN,
  distribution: distributions(),
});

/** The passengers of the airports, a layer of the map of the home page. */
const airportsDataset = ({ month, updated, source }: AirportPassengers) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Pasajeros de los aeropuertos de España",
  description:
    "Pasajeros de cada aeropuerto español en el último mes con datos de todos, y su variación frente al mismo mes del año anterior. Salen de Eurostat (avia_paoa) y se dibujan sobre el mapa.",
  url: `${SITE_URL}/?capa=aeropuertos`,
  keywords: ["aeropuertos", "pasajeros", "tráfico aéreo", "España"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: CC_BY,
  dateModified: updated,
  temporalCoverage: month,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: EUROSTAT,
  isBasedOn: source.url,
  distribution: download("aeropuertos.json"),
});

/** Terremotos recientes del IGN, una capa del mapa de la portada. */
const earthquakesDataset = ({ updated, source }: EarthquakeData) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Terremotos recientes en España y su entorno",
  description:
    "Terremotos de los últimos 3, 10 y 30 días en España y su entorno, con magnitud, profundidad, lugar y hora UTC. Los publica el Instituto Geográfico Nacional y se consultan en directo en el mapa.",
  url: `${SITE_URL}/?capa=terremotos`,
  keywords: ["terremotos", "sismos", "IGN", "magnitud", "España"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: CC_BY,
  dateModified: updated,
  temporalCoverage: `${new Date(Date.parse(updated) - 30 * 86_400_000).toISOString().slice(0, 10)}/${updated.slice(0, 10)}`,
  spatialCoverage: { "@type": "Place", name: "España y su entorno" },
  creator: IGN,
  isBasedOn: source.url,
  distribution: download("terremotos.json"),
});

/** The series of the INE in /indicadores. */
const indicatorsDataset = (series: IneSeries) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Indicadores de España: inflación, PIB, paro, población y vivienda",
  description: indicatorsDescription(series),
  url: `${SITE_URL}/indicadores`,
  keywords: ["IPC", "inflación", "PIB", "paro", "EPA", "población", "vivienda", "INE", "España"],
  variableMeasured: INE_INDICATORS.map((indicator) => indicator.title),
  inLanguage: "es",
  isAccessibleForFree: true,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: INE,
  isBasedOn: "https://www.ine.es/",
  distribution: download("indicadores.json"),
});

/** /europa reads Eurostat from the browser: no file of its own. */
const europeDataset = () => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "España frente a la Unión Europea: paro, inflación y PIB",
  description:
    "Paro, paro juvenil, inflación (IPCA) y crecimiento del PIB de España frente a la media de la Unión Europea, en las series de Eurostat.",
  url: `${SITE_URL}/europa`,
  keywords: ["Unión Europea", "Eurostat", "paro", "inflación", "PIB", "España"],
  variableMeasured: EURO_INDICATORS.map((indicator) => indicator.title),
  inLanguage: "es",
  isAccessibleForFree: true,
  license: CC_BY,
  spatialCoverage: [
    { "@type": "Place", name: "España" },
    { "@type": "Place", name: "Unión Europea" },
  ],
  creator: EUROSTAT,
  isBasedOn: "https://ec.europa.eu/eurostat",
});

/** The monthly reserves of the Islas Baleares, on their page. */
const balearicDataset = (path: string, data: NonNullable<IslandData["balearic"]>) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Reservas hídricas de las Islas Baleares",
  description:
    "Reservas de agua de Mallorca, Menorca, Eivissa y del conjunto de las Islas Baleares, en porcentaje, y el índice de sequía, que publica cada mes el Govern balear.",
  url: `${SITE_URL}/${path}`,
  keywords: ["reservas hídricas", "sequía", "Mallorca", "Menorca", "Eivissa", "Islas Baleares"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: data.licenseUrl,
  temporalCoverage: data.reserves.month,
  spatialCoverage: { "@type": "Place", name: "Islas Baleares" },
  creator: { "@type": "Organization", name: "Govern de les Illes Balears", url: "https://www.caib.es/" },
  isBasedOn: data.reserves.url,
  distribution: download("baleares.json"),
});

/** The galleries, wells and springs of Tenerife, on its page. */
const tenerifeDataset = (path: string, data: NonNullable<IslandData["tenerife"]>) => {
  const years = data.totals.galerias.map((t) => t.year);
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Galerías, pozos y manantiales de Tenerife",
    description:
      "Caudal de las galerías y los pozos de Tenerife cada año, en litros por segundo, y dónde está cada galería, pozo y manantial, según el inventario del Consejo Insular de Aguas.",
    url: `${SITE_URL}/${path}`,
    keywords: ["galerías", "pozos", "manantiales", "aguas subterráneas", "Tenerife", "Canarias"],
    inLanguage: "es",
    isAccessibleForFree: true,
    license: data.licenseUrl,
    temporalCoverage: `${Math.min(...years)}/${Math.max(...years)}`,
    spatialCoverage: { "@type": "Place", name: "Tenerife" },
    creator: { "@type": "Organization", name: data.publisher },
    isBasedOn: data.url,
    distribution: download("captaciones-tenerife.json"),
  };
};

/** Data that some pages describe besides the reservoirs. */
export interface PageData extends IslandData {
  airports?: AirportPassengers;
  earthquakes?: EarthquakeData;
  ine?: IneSeries;
}

/** What the page is about, for search engines (JSON-LD). */
export function structuredData(path: string, snapshot: ReservoirSnapshot, data: PageData = {}): object[] {
  if (path === "") {
    return [
      {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: "OpenData",
        alternateName: ["OpenData España", "opendata.manuelcerezo.com"],
        url: `${SITE_URL}/`,
        inLanguage: "es",
      },
      ...(data.airports ? [airportsDataset(data.airports)] : []),
      ...(data.earthquakes ? [earthquakesDataset(data.earthquakes)] : []),
    ];
  }
  if (path === "embalses") return [dataset(snapshot)];
  if (path === "indicadores") return data.ine ? [indicatorsDataset(data.ine)] : [];
  if (path === "europa") return [europeDataset()];

  const home: Crumb = { name: "Embalses de España", path: "embalses" };
  const basinCrumb = (name: string): Crumb => ({
    name: `Embalses ${ofBasin(name)}`,
    path: basinPath(name).slice(1),
  });
  const basin = groupByBasin(snapshot.reservoirs).find((b) => basinPath(b.name) === `/${path}`);
  if (basin) return [breadcrumb([home, basinCrumb(basin.name)]), basinDataset(basin, snapshot)];
  const island = ISLAND_ZONES.find((zone) => islandPath(zone) === `/${path}`);
  if (island) {
    const own =
      island.group === "baleares" && data.balearic
        ? [balearicDataset(path, data.balearic)]
        : island.slug === "tenerife" && data.tenerife
          ? [tenerifeDataset(path, data.tenerife)]
          : [];
    return [breadcrumb([home, { name: islandTitle(island), path }]), ...own];
  }
  const reservoir = snapshot.reservoirs.find((r) => `embalses/${r.slug}` === path);
  if (reservoir) {
    return [
      breadcrumb([home, basinCrumb(reservoir.basin), { name: reservoir.name, path }]),
      reservoirDataset(reservoir, snapshot),
    ];
  }
  return [];
}

/** Pages of the teletext that repeat what is elsewhere. */
const isRepeated = (path: string) => /^embalses\/teletexto\/(?!888)/.test(path);

/**
 * `date` is the one of the bulletin, for the pages of the reservoirs. Other
 * pages only carry a date when it is known (`dates`): a wrong one would make
 * Google distrust them all.
 */
export function sitemap(paths: string[], date: string, dates: Record<string, string> = {}): string {
  const urls = paths
    .filter((path) => !isRepeated(path))
    .map((path) => {
      const known = dates[path] ?? (path === "" || path.startsWith("embalses") ? date : null);
      const updated = known ? `<lastmod>${known}</lastmod>` : "";
      return `  <url><loc>${SITE_URL}/${path}</loc>${updated}</url>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
}
