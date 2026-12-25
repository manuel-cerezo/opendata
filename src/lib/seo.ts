import { weekDates } from "@/constants/deaths";
import { EURO_INDICATORS } from "@/constants/euroIndicators";
import { EURIBOR, MORTGAGE_INDICATORS } from "@/constants/ineIndicators";
import { INE_INDICATORS } from "@/constants/ineIndicators";
import type { AirportPassengers } from "./api/aeropuertos";
import type { FuelPrices } from "./api/carburantes";
import type { Electricity } from "./api/electricidad";
import type { ReservoirSnapshot } from "./api/embalses";
import type { EarthquakeData } from "./api/terremotos";
import type { IneSeries } from "./api/ine";
import type { MortgageSeries } from "./api/hipotecas";
import { EURIBOR_PATH, euriborDescription, latestReading } from "./hipotecas";
import type { Unemployment } from "./linkPreviews";
import { PARO_PATH, paroProvinceDescription, paroProvincePath, paroSpainDescription, unemploymentProvinces, type UnemploymentProvince } from "./paro";
import { registeredFigures } from "./unemployment";
import type { RoadDeaths } from "./api/trafico";
import { TRAFFIC_PATH, trafficDescription } from "./trafico";
import type { HousingValues } from "./api/vivienda";
import { HOUSING_PATH, housingDescription } from "./vivienda";
import type { WeeklyDeaths } from "./api/defunciones";
import { DEATHS_PATH, deathsDescription } from "./defunciones";
import type { OliveOilPrices } from "./api/aceite";
import { OIL_PATH, oilDescription, weekOf } from "./aceite";
import type { Broadband } from "./api/bandaAncha";
import { BROADBAND_PATH, broadbandDescription } from "./bandaAncha";
import { FIRST_YEAR } from "@/constants/wildfires";
import type { BurnedArea } from "./api/incendios";
import { FIRES_PATH, firesDescription } from "./incendios";
import type { Padron } from "./api/padron";
import { PADRON_PATH, padronDescription, padronProvinceDescription, padronProvincePath, padronProvinces, type PadronProvinceSummary } from "./padron";
import type { KnownCrime } from "./api/criminalidad";
import { CRIME_PATH, crimeDescription } from "./criminalidad";
import { CIPAJ_CATALOG_URL, CIPAJ_LICENSE_URL, CIPAJ_PATH, CIPAJ_TOPICS, type CipajData } from "./cipaj";
import { ELECTRICITY_PATH, electricityDescription } from "./electricidad";
import { FUEL_PATH, fuelProvinceDescription, fuelProvincePath, fuelProvinces, fuelSpainDescription, type FuelProvince } from "./carburantes";
import { basinChanges, basinPath, groupByBasin, ofBasin, type Basin } from "./embalses";
import { basinDescription, pantanoNames, provinceDescription, reservoirDatasetName, reservoirDescription, reservoirLabel } from "./embalsesSeo";
import { GRAN_CANARIA } from "./granCanaria";
import { ISLAND_ZONES, islandPath, islandTitle, type IslandZone } from "./islands";
import type { IslandData } from "./islandSeo";
import { indicatorsDescription } from "./pagesSeo";
import { groupByProvince, provincePath, type Province } from "./provincias";
import { listText, otherNames, reservoirProvinces } from "./reservoirNames";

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
const BDE = { "@type": "Organization", name: "Banco de España", url: "https://www.bde.es/" };
const EUROSTAT = { "@type": "Organization", name: "Eurostat", url: "https://ec.europa.eu/eurostat" };
const IGN = { "@type": "Organization", name: "Instituto Geográfico Nacional", url: "https://www.ign.es/" };
const CC_BY = "https://creativecommons.org/licenses/by/4.0/";

const download = (file: string) => ({
  "@type": "DataDownload",
  encodingFormat: file.endsWith(".csv") ? "text/csv" : "application/json",
  contentUrl: `${SITE_URL}/data/${file}`,
});

/** The bulletin's files in JSON and CSV, plus the series since 1988 of Spain and each basin. */
const distributions = () =>
  ["embalses.json", "embalses.csv", "embalses-historico.json", "embalses-historico.csv"].map(download);

/** The service of the Ministry with the weekly series of each reservoir, which its page draws. */
const RESERVOIR_SERIES =
  "https://services-eu1.arcgis.com/RvnYk1PBUJ9rrAuT/arcgis/rest/services/Embalses_Total/FeatureServer/0/query";

/** What the Datasets of the reservoirs measure. */
const VARIABLES = ["Agua embalsada (hm³)", "Capacidad (hm³)", "Porcentaje de llenado", "Variación semanal (hm³)"];

/** Since when the weekly series go (embalses-historico.json), or the last ten years of embalses.json. */
const coverage = ({ date, history }: ReservoirSnapshot, archiveStart?: string) =>
  `${archiveStart ?? history[0][0]}/${date}`;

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

const dataset = (snapshot: ReservoirSnapshot, archiveStart?: string) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Nivel de los embalses de España",
  description:
    "Agua embalsada y capacidad, en hm³, de cada embalse peninsular de más de 5 hm³, con su variación semanal, el dato de hace un año y la media de los últimos diez. Se actualiza cada semana con el boletín hidrológico del Ministerio.",
  url: `${SITE_URL}/embalses`,
  keywords: ["embalses", "pantanos", "agua embalsada", "sequía", "cuencas hidrográficas", "España"],
  variableMeasured: VARIABLES,
  inLanguage: "es",
  isAccessibleForFree: true,
  dateModified: snapshot.date,
  temporalCoverage: coverage(snapshot, archiveStart),
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: CREATOR,
  isBasedOn: BOLETIN,
  distribution: distributions(),
});

/** The Dataset of a basin page, next to its breadcrumbs. */
const basinDataset = (basin: Basin, snapshot: ReservoirSnapshot, archiveStart?: string) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: `Nivel de los embalses ${ofBasin(basin.name)}`,
  description: basinDescription({ ...basin, ...basinChanges(basin), date: snapshot.date }),
  url: `${SITE_URL}${basinPath(basin.name)}`,
  keywords: ["embalses", "pantanos", "agua embalsada", "reserva hídrica", basin.name, "España"],
  variableMeasured: VARIABLES,
  inLanguage: "es",
  isAccessibleForFree: true,
  dateModified: snapshot.date,
  temporalCoverage: coverage(snapshot, archiveStart),
  spatialCoverage: { "@type": "Place", name: basin.name },
  creator: CREATOR,
  isBasedOn: BOLETIN,
  distribution: distributions(),
});

/** The Dataset of a province page, next to its breadcrumbs. */
const provinceDataset = (province: Province, snapshot: ReservoirSnapshot, archiveStart?: string) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: `Nivel de los embalses de ${province.name}`,
  alternateName: `Nivel de los pantanos de ${province.name}`,
  description: provinceDescription({
    ...province,
    ...basinChanges(province),
    count: province.reservoirs.length,
    date: snapshot.date,
  }),
  url: `${SITE_URL}${provincePath(province.name)}`,
  keywords: ["embalses", "pantanos", "agua embalsada", "nivel del agua", province.name, "España"],
  variableMeasured: VARIABLES,
  inLanguage: "es",
  isAccessibleForFree: true,
  dateModified: snapshot.date,
  temporalCoverage: coverage(snapshot, archiveStart),
  spatialCoverage: { "@type": "AdministrativeArea", name: `Provincia de ${province.name}` },
  creator: CREATOR,
  isBasedOn: BOLETIN,
  distribution: distributions(),
});

/**
 * The Dataset of a reservoir page, with where it is, next to its breadcrumbs.
 * Without temporalCoverage: the series of each reservoir starts when the
 * Ministry has it, 1988 for most but not all.
 */
const reservoirDataset = (r: ReservoirSnapshot["reservoirs"][number], { date }: ReservoirSnapshot) => {
  const pantano = pantanoNames(r);
  const provinces = reservoirProvinces(r.slug);
  const series = new URL(RESERVOIR_SERIES);
  series.search = new URLSearchParams({
    where: `EMBALSE_ID=${r.id} AND agua_actual IS NOT NULL`,
    outFields: "fecha,agua_actual",
    orderByFields: "fecha",
    f: "json",
  }).toString();
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: reservoirDatasetName(r),
    ...(pantano && { alternateName: `Nivel del ${pantano}` }),
    description: reservoirDescription(r, date),
    url: `${SITE_URL}/embalses/${r.slug}`,
    keywords: ["embalse", "pantano", "nivel del agua", r.name, ...otherNames(r.slug), r.basin, ...provinces, "España"],
    variableMeasured: VARIABLES,
    inLanguage: "es",
    isAccessibleForFree: true,
    dateModified: date,
    spatialCoverage: {
      "@type": "Place",
      name: reservoirLabel(r),
      geo: { "@type": "GeoCoordinates", latitude: r.lat, longitude: r.lon },
      ...(provinces.length && {
        containedInPlace: provinces.map((name) => ({ "@type": "AdministrativeArea", name: `Provincia de ${name}` })),
      }),
    },
    creator: CREATOR,
    isBasedOn: BOLETIN,
    distribution: [
      download("embalses.json"),
      download("embalses.csv"),
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: series.toString() },
    ],
  };
};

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
  keywords: ["IPC", "inflación", "PIB", "paro", "EPA", "población", "defunciones", "vivienda", "hipotecas", "turismo", "INE", "España"],
  variableMeasured: INE_INDICATORS.map((indicator) => indicator.title),
  inLanguage: "es",
  isAccessibleForFree: true,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: INE,
  isBasedOn: "https://www.ine.es/",
  distribution: download("indicadores.json"),
});

/** The Euríbor and the average rate of the mortgages in /euribor (OD-51). */
const mortgageDataset = (series: MortgageSeries) => {
  const euribor = series[EURIBOR] ?? [];
  const last = latestReading(euribor);
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Euríbor a un año y tipo medio de las hipotecas en España",
    description: euriborDescription(series),
    url: `${SITE_URL}${EURIBOR_PATH}`,
    keywords: ["Euríbor", "Euríbor hoy", "hipotecas", "IRPH", "tipo de interés", "Banco de España"],
    variableMeasured: MORTGAGE_INDICATORS.map((indicator) => indicator.title),
    inLanguage: "es",
    isAccessibleForFree: true,
    ...(euribor.length && last ? { temporalCoverage: `${euribor[0][0]}/${last.period}` } : {}),
    spatialCoverage: { "@type": "Place", name: "España" },
    creator: BDE,
    isBasedOn: "https://www.bde.es/webbe/es/estadisticas/temas/tipos-interes.html",
    distribution: download("hipotecas.json"),
  };
};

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

/** The reservoirs of Ceuta or Melilla, read once a day from the SAIH Guadalquivir. */
const cityDataset = (path: string, zone: IslandZone, data: NonNullable<IslandData["cities"]>) => {
  const names = data.reservoirs.filter((r) => r.city === zone.name).map((r) => r.name);
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `Embalses de ${zone.name}`,
    description: `Agua embalsada en ${listText(names)}, en hectómetros cúbicos y en porcentaje de su capacidad, según el SAIH de la Confederación Hidrográfica del Guadalquivir. Datos no contrastados.`,
    url: `${SITE_URL}/${path}`,
    keywords: ["embalses", ...names, zone.name],
    inLanguage: "es",
    isAccessibleForFree: true,
    temporalCoverage: data.updated.slice(0, 10),
    spatialCoverage: { "@type": "Place", name: zone.name },
    creator: { "@type": "Organization", name: "Confederación Hidrográfica del Guadalquivir", url: "https://www.chguadalquivir.es/" },
    isBasedOn: data.url,
    distribution: download("ceuta-melilla.json"),
  };
};

/** The dams of the Consejo Insular de Aguas de Gran Canaria, at the end of each month. */
const granCanariaDataset = (path: string, data: NonNullable<IslandData["granCanaria"]>) => {
  const names = data.reservoirs.map((r) => r.name);
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: "Presas de Gran Canaria",
    description: `Agua embalsada a fin de cada mes en las presas de ${listText(names)}, en metros cúbicos y en porcentaje de su capacidad, según el Consejo Insular de Aguas de Gran Canaria.`,
    url: `${SITE_URL}/${path}`,
    keywords: ["presas", "embalses", ...names, "Gran Canaria"],
    inLanguage: "es",
    isAccessibleForFree: true,
    temporalCoverage: `${data.months[0]?.month ?? data.month}/${data.month}`,
    spatialCoverage: { "@type": "Place", name: "Gran Canaria" },
    creator: { "@type": "Organization", name: "Consejo Insular de Aguas de Gran Canaria", url: "https://www.aguasgrancanaria.com/" },
    isBasedOn: data.file,
    distribution: download("presas-gran-canaria.json"),
  };
};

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

/** Los anuncios del CIPAJ, la única ficha del catálogo con página propia (OD-77). */
const cipajDataset = ({ checked, source }: CipajData) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Anuncios para jóvenes del CIPAJ de Zaragoza",
  alternateName: "Anuncios de Info Joven Zaragoza",
  description: `Anuncios gratuitos para jóvenes de 14 a 30 años de Zaragoza: ${CIPAJ_TOPICS}, en oferta y en demanda. Los publica el Ayuntamiento de Zaragoza (CIPAJ, hoy Info Joven) en sus datos abiertos.`,
  url: `${SITE_URL}/${CIPAJ_PATH}`,
  sameAs: CIPAJ_CATALOG_URL,
  keywords: ["CIPAJ", "Info Joven", "anuncios", "empleo", "clases particulares", "jóvenes", "Zaragoza"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: CIPAJ_LICENSE_URL,
  dateModified: checked,
  spatialCoverage: { "@type": "Place", name: "Zaragoza" },
  creator: { "@type": "Organization", name: "Ayuntamiento de Zaragoza", url: "https://www.zaragoza.es/" },
  isBasedOn: `${source.url}.json`,
  distribution: [
    { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${source.url}.json` },
    download("cipaj.json"),
  ],
});

/** The service of the Ministry with the prices of every station, and our files. */
const FUEL_API = "https://energia.serviciosmin.gob.es/ServiciosRESTCarburantes/PreciosCarburantes/help";
const FUEL_FILES = ["carburantes.json", "carburantes-historico.json", "carburantes-gasolineras.json"];
const FUEL_VARIABLES = ["Precio medio de la gasolina 95 E5 (€/l)", "Precio medio del gasóleo A (€/l)"];

/** The prices of petrol and diesel: of Spain and its provinces, or of one province. */
const fuelDataset = (fuel: FuelPrices, province?: FuelProvince) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: province ? `Precio de la gasolina y el diésel en ${province.name}` : "Precio de la gasolina y el diésel por provincias",
  description: province
    ? fuelProvinceDescription(province.name, province.prices, fuel.date)
    : `${fuelSpainDescription(fuel)} Media de los precios de todas las gasolineras, cada día.`,
  url: `${SITE_URL}${province ? fuelProvincePath(province.name) : FUEL_PATH}`,
  keywords: ["precio gasolina", "precio diésel", "gasóleo", "carburantes", "gasolineras", province?.name ?? "provincias", "España"],
  variableMeasured: FUEL_VARIABLES,
  inLanguage: "es",
  isAccessibleForFree: true,
  license: CC_BY,
  dateModified: fuel.date,
  spatialCoverage: province
    ? { "@type": "AdministrativeArea", name: `Provincia de ${province.name}` }
    : { "@type": "Place", name: "España" },
  creator: CREATOR,
  isBasedOn: FUEL_API,
  distribution: FUEL_FILES.map(download),
});

/** Where the electricity comes from, week by week, from Red Eléctrica (OD-47). */
const electricityDataset = (data: Electricity) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Electricidad de España por fuente y demanda, semana a semana",
  description: `${electricityDescription(data)} Las 52 últimas semanas, con la demanda y el porcentaje renovable.`,
  url: `${SITE_URL}${ELECTRICITY_PATH}`,
  keywords: ["electricidad", "renovables", "mix eléctrico", "demanda eléctrica", "eólica", "solar", "Red Eléctrica", "España"],
  variableMeasured: ["Electricidad producida por fuente (GWh)", "Demanda de electricidad (GWh)", "Electricidad renovable (%)"],
  inLanguage: "es",
  isAccessibleForFree: true,
  dateModified: data.updated,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: { "@type": "Organization", name: "Red Eléctrica", url: "https://www.ree.es/" },
  creditText: `Fuente: Red Eléctrica (REData). Última actualización de los datos: ${data.updated}.`,
  isBasedOn: "https://www.ree.es/es/datos/apidatos",
});

const SEPE = { "@type": "Organization", name: "Servicio Público de Empleo Estatal (SEPE)", url: "https://www.sepe.es/" };
const SOCIAL_SECURITY = { "@type": "Organization", name: "Seguridad Social", url: "https://www.seg-social.es/" };

/**
 * Registered unemployment of every month: of Spain and its provinces, or of one province (OD-49);
 * with the affiliates to the Social Security (OD-55).
 */
const paroDataset = ({ registered, affiliates }: Unemployment, province?: UnemploymentProvince) => {
  const spain = registeredFigures(registered.months, registered.spain)!;
  return {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: province ? `Paro registrado en ${province.name}, cada mes` : "Paro registrado por provincias, cada mes",
    description: province ? paroProvinceDescription(province.name, province.figures, province.rate) : paroSpainDescription(spain),
    url: `${SITE_URL}${province ? paroProvincePath(province.name) : PARO_PATH}`,
    keywords: [
      "paro",
      "paro registrado",
      "desempleo",
      "SEPE",
      "EPA",
      ...(affiliates ? ["afiliados", "Seguridad Social", "empleo"] : []),
      province?.name ?? "provincias",
      "España",
    ],
    variableMeasured: [
      "Paro registrado (personas)",
      "Tasa de paro de la EPA (%)",
      ...(affiliates ? ["Afiliados medios a la Seguridad Social"] : []),
    ],
    inLanguage: "es",
    isAccessibleForFree: true,
    temporalCoverage: `${registered.months[0]}/${registered.months.at(-1)}`,
    dateModified: [registered.updated, affiliates?.updated ?? ""].sort().at(-1),
    spatialCoverage: province
      ? { "@type": "AdministrativeArea", name: `Provincia de ${province.name}` }
      : { "@type": "Place", name: "España" },
    creator: affiliates ? [SEPE, INE, SOCIAL_SECURITY] : [SEPE, INE],
    isBasedOn: affiliates ? [registered.source.url, affiliates.source.url] : registered.source.url,
    distribution: ["paro-registrado.json", "paro-provincias.json", ...(affiliates ? ["afiliados.json"] : [])].map(download),
  };
};

/** The dead on the roads, from the DGT (OD-61). */
const trafficDataset = (data: RoadDeaths) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Muertos en las carreteras de España, cada mes y por provincia",
  description: `${trafficDescription(data)} Desde ${Object.keys(data.months)[0]}.`,
  url: `${SITE_URL}${TRAFFIC_PATH}`,
  keywords: ["seguridad vial", "accidentes de tráfico", "fallecidos", "muertos en carretera", "siniestralidad", "DGT", "provincias", "España"],
  variableMeasured: ["Fallecidos a 24 horas en vías interurbanas", "Fallecidos a 30 días", "Accidentes con víctimas", "Heridos hospitalizados"],
  inLanguage: "es",
  isAccessibleForFree: true,
  temporalCoverage: `${Object.keys(data.months)[0]}/${data.until}`,
  dateModified: data.until,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: { "@type": "Organization", name: "Dirección General de Tráfico (DGT)", url: "https://www.dgt.es/" },
  creditText: `Origen de los datos: Dirección General de Tráfico (DGT). Datos provisionales hasta el ${data.until}.`,
  isBasedOn: "https://www.dgt.es/menusecundario/dgt-en-cifras/",
  distribution: [download("trafico.json")],
});

/** The appraised value of housing, from the Ministerio de Vivienda (OD-65). */
const housingDataset = (data: HousingValues) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Valor tasado de la vivienda libre por provincias, cada trimestre",
  description: housingDescription(data),
  url: `${SITE_URL}${HOUSING_PATH}`,
  keywords: ["precio de la vivienda", "valor tasado", "tasación", "metro cuadrado", "vivienda libre", "provincias", "España"],
  variableMeasured: ["Valor tasado medio de la vivienda libre (€/m²)"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: data.source.licenseUrl,
  temporalCoverage: `${data.quarters[0].slice(0, 4)}/${data.quarters.at(-1)!.slice(0, 4)}`,
  dateModified: data.updated,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: { "@type": "Organization", name: data.source.publisher, url: "https://www.mivau.gob.es/" },
  creditText: `Origen de los datos: ${data.source.publisher}. Última actualización: ${data.updated}.`,
  isBasedOn: data.source.catalog,
  distribution: [download("vivienda.json")],
});

/** The deaths of each week, from the INE (OD-54). */
const deathsDataset = (data: WeeklyDeaths) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Defunciones de cada semana en España y por comunidades autónomas",
  description: deathsDescription(data),
  url: `${SITE_URL}${DEATHS_PATH}`,
  keywords: ["defunciones", "mortalidad", "muertes por semana", "EDeS", "INE", "comunidades autónomas", "España"],
  variableMeasured: ["Defunciones por semana"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: data.source.terms,
  temporalCoverage: `${weekDates(data.weeks[0]).start}/${weekDates(data.weeks.at(-1)!).end}`,
  dateModified: data.updated,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: INE,
  creditText: `Elaboración propia con datos extraídos del sitio web del INE: www.ine.es. Última actualización: ${data.updated}.`,
  isBasedOn: data.source.url,
  distribution: download("defunciones.json"),
});

/** The price of olive oil at the mill, from the European Commission (OD-64). */
const oilDataset = (data: OliveOilPrices) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Precio del aceite de oliva en origen en España, cada semana",
  description: oilDescription(data),
  url: `${SITE_URL}${OIL_PATH}`,
  keywords: ["precio del aceite de oliva", "aceite en origen", "virgen extra", "virgen", "lampante", "almazara", "Jaén", "España"],
  variableMeasured: ["Precio medio en origen del aceite de oliva virgen extra, virgen y lampante (€/100 kg)"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: data.source.licenseUrl,
  temporalCoverage: `${data.weeks[0]}/${weekOf(data.weeks.at(-1)!).end}`,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: { "@type": "Organization", name: data.source.publisher, url: "https://commission.europa.eu/" },
  creditText: `Fuente: ${data.source.publisher}, con los precios que comunica España (${data.source.license}).`,
  isBasedOn: data.source.url,
  distribution: download("aceite.json"),
});

/** The lines of fixed broadband, from the CNMC (OD-66). Its licence asks to share what comes from it under the same one. */
const broadbandDataset = (data: Broadband) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Líneas de banda ancha fija en España por tecnología y provincia",
  description: broadbandDescription(data),
  url: `${SITE_URL}${BROADBAND_PATH}`,
  keywords: ["banda ancha fija", "fibra óptica", "FTTH", "ADSL", "cable", "HFC", "internet", "provincias", "España"],
  variableMeasured: ["Líneas contratadas de banda ancha fija por tecnología", "Líneas de banda ancha fija por cada 100 habitantes"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: data.source.licenseUrl,
  temporalCoverage: `${data.months[0]}/${data.months.at(-1)!}`,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: { "@type": "Organization", name: data.source.publisher, url: "https://www.cnmc.es/" },
  creditText: `Origen de los datos: ${data.source.publisher} (${data.source.license}), con cambios.`,
  isBasedOn: [data.source.url, data.source.provincesUrl],
  distribution: download("banda-ancha.json"),
});

/** The area burned in Spain each week, from EFFIS (OD-58). */
const firesDataset = (data: BurnedArea) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Superficie quemada por incendios en España, cada semana",
  description: firesDescription(data),
  url: `${SITE_URL}${FIRES_PATH}`,
  keywords: ["incendios forestales", "superficie quemada", "hectáreas quemadas", "EFFIS", "Copernicus", "España"],
  variableMeasured: ["Superficie quemada estimada por satélite, en incendios de unas 30 hectáreas o más (ha)"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: data.source.licenseUrl,
  temporalCoverage: `${FIRST_YEAR}-01-01/${data.until}`,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: { "@type": "Organization", name: data.source.publisher, url: "https://forest-fire.emergency.copernicus.eu/" },
  creditText: `Fuente: ${data.source.publisher}, © Unión Europea (${data.source.license}), con cambios.`,
  isBasedOn: data.source.url,
  distribution: download("incendios.json"),
});

/** The people of every municipality, from the INE: of Spain, or of one province (OD-80). */
const padronDataset = (data: Padron, province?: PadronProvinceSummary) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: province ? `Población de los municipios de ${province.name}, cada año` : "Población de los municipios de España, cada año",
  description: province ? padronProvinceDescription(province.name, province, data.years) : padronDescription(data),
  url: `${SITE_URL}${province ? padronProvincePath(province.name) : PADRON_PATH}`,
  keywords: ["población", "habitantes", "padrón", "municipios", "censo", "INE", province?.name ?? "provincias", "España"],
  variableMeasured: ["Habitantes empadronados a 1 de enero", ...(province ? ["Hombres y mujeres empadronados, el último año"] : [])],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: CC_BY,
  temporalCoverage: `${data.years[0]}/${data.years.at(-1)}`,
  dateModified: data.updated,
  spatialCoverage: province
    ? { "@type": "AdministrativeArea", name: `Provincia de ${province.name}` }
    : { "@type": "Place", name: "España" },
  creator: INE,
  isBasedOn: data.source.table,
  distribution: province ? [download(`padron/${province.code}.json`)] : [download("padron.json"), download("padron/municipios.json")],
});

/** The offences known to the police in each province, from the Ministerio del Interior (OD-62). */
const crimeDataset = (data: KnownCrime) => ({
  "@context": "https://schema.org",
  "@type": "Dataset",
  name: "Delitos conocidos en España, por provincia y tipo",
  description: crimeDescription(data),
  url: `${SITE_URL}${CRIME_PATH}`,
  keywords: ["criminalidad", "delitos", "infracciones penales", "Ministerio del Interior", "provincias", "España"],
  variableMeasured: ["Infracciones penales conocidas, acumuladas desde el 1 de enero", "Infracciones penales conocidas por cada 1.000 habitantes"],
  inLanguage: "es",
  isAccessibleForFree: true,
  license: data.source.terms,
  temporalCoverage: `${data.years[0]}-01-01/${data.until}`,
  spatialCoverage: { "@type": "Place", name: "España" },
  creator: { "@type": "Organization", name: "Ministerio del Interior", url: "https://www.interior.gob.es/" },
  creditText: `Origen de los datos: ${data.source.publisher}. Población: ${data.source.population}.`,
  isBasedOn: [data.source.url, data.source.populationUrl],
  distribution: download("criminalidad.json"),
});

/** Data that some pages describe besides the reservoirs. */
export interface PageData extends IslandData {
  /** First week of embalses-historico.json. */
  archiveStart?: string;
  airports?: AirportPassengers;
  earthquakes?: EarthquakeData;
  ine?: IneSeries;
  mortgage?: MortgageSeries;
  cipaj?: CipajData;
  fuel?: FuelPrices;
  electricity?: Electricity;
  unemployment?: Unemployment;
  roadDeaths?: RoadDeaths;
  housing?: HousingValues;
  deaths?: WeeklyDeaths;
  oliveOil?: OliveOilPrices;
  broadband?: Broadband;
  burnedArea?: BurnedArea;
  padron?: Padron;
  knownCrime?: KnownCrime;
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
  if (path === "embalses") return [dataset(snapshot, data.archiveStart)];
  if (path === "indicadores") return data.ine ? [indicatorsDataset(data.ine)] : [];
  if (path === "europa") return [europeDataset()];
  if (path === EURIBOR_PATH.slice(1)) return data.mortgage ? [mortgageDataset(data.mortgage)] : [];
  if (path === CIPAJ_PATH) return data.cipaj ? [cipajDataset(data.cipaj)] : [];
  if (path === FUEL_PATH.slice(1)) return data.fuel ? [fuelDataset(data.fuel)] : [];
  if (path === ELECTRICITY_PATH.slice(1)) return data.electricity ? [electricityDataset(data.electricity)] : [];
  if (path.startsWith(`${FUEL_PATH.slice(1)}/`)) {
    const province = data.fuel && fuelProvinces(data.fuel).find((p) => fuelProvincePath(p.name) === `/${path}`);
    if (!data.fuel || !province) return [];
    return [
      breadcrumb([
        { name: "Precio de la gasolina y el diésel", path: FUEL_PATH.slice(1) },
        { name: `Gasolina y diésel en ${province.name}`, path },
      ]),
      fuelDataset(data.fuel, province),
    ];
  }

  if (path === TRAFFIC_PATH.slice(1)) return data.roadDeaths ? [trafficDataset(data.roadDeaths)] : [];
  if (path === HOUSING_PATH.slice(1)) return data.housing ? [housingDataset(data.housing)] : [];
  if (path === DEATHS_PATH.slice(1)) return data.deaths ? [deathsDataset(data.deaths)] : [];
  if (path === OIL_PATH.slice(1)) return data.oliveOil ? [oilDataset(data.oliveOil)] : [];
  if (path === BROADBAND_PATH.slice(1)) return data.broadband ? [broadbandDataset(data.broadband)] : [];
  if (path === FIRES_PATH.slice(1)) return data.burnedArea ? [firesDataset(data.burnedArea)] : [];
  if (path === PADRON_PATH.slice(1)) return data.padron ? [padronDataset(data.padron)] : [];
  if (path.startsWith(`${PADRON_PATH.slice(1)}/`)) {
    const { padron } = data;
    const province = padron && padronProvinces(padron).find((p) => padronProvincePath(p.name) === `/${path}`);
    if (!padron || !province) return [];
    return [
      breadcrumb([
        { name: "Población por municipios", path: PADRON_PATH.slice(1) },
        { name: `Población de ${province.name}`, path },
      ]),
      padronDataset(padron, province),
    ];
  }
  if (path === CRIME_PATH.slice(1)) return data.knownCrime ? [crimeDataset(data.knownCrime)] : [];
  if (path === PARO_PATH.slice(1)) return data.unemployment ? [paroDataset(data.unemployment)] : [];
  if (path.startsWith(`${PARO_PATH.slice(1)}/`)) {
    const { unemployment } = data;
    const province = unemployment && unemploymentProvinces(unemployment.registered, unemployment.rates).find((p) => paroProvincePath(p.name) === `/${path}`);
    if (!unemployment || !province) return [];
    return [
      breadcrumb([
        { name: "Paro por provincias", path: PARO_PATH.slice(1) },
        { name: `Paro en ${province.name}`, path },
      ]),
      paroDataset(unemployment, province),
    ];
  }

  const home: Crumb = { name: "Embalses de España", path: "embalses" };
  const basinCrumb = (name: string): Crumb => ({
    name: `Embalses ${ofBasin(name)}`,
    path: basinPath(name).slice(1),
  });
  const basin = groupByBasin(snapshot.reservoirs).find((b) => basinPath(b.name) === `/${path}`);
  if (basin) return [breadcrumb([home, basinCrumb(basin.name)]), basinDataset(basin, snapshot, data.archiveStart)];
  const province = groupByProvince(snapshot.reservoirs).find((p) => provincePath(p.name) === `/${path}`);
  if (province) {
    return [
      breadcrumb([home, { name: `Embalses de ${province.name}`, path }]),
      provinceDataset(province, snapshot, data.archiveStart),
    ];
  }
  const island = ISLAND_ZONES.find((zone) => islandPath(zone) === `/${path}`);
  if (island) {
    const own =
      island.group === "baleares" && data.balearic
        ? [balearicDataset(path, data.balearic)]
        : island.slug === "tenerife" && data.tenerife
          ? [tenerifeDataset(path, data.tenerife)]
          : island.group === "ciudad" && data.cities
            ? [cityDataset(path, island, data.cities)]
            : island.slug === GRAN_CANARIA && data.granCanaria
              ? [granCanariaDataset(path, data.granCanaria)]
              : [];
    return [breadcrumb([home, { name: islandTitle(island), path }]), ...own];
  }
  const reservoir = snapshot.reservoirs.find((r) => `embalses/${r.slug}` === path);
  if (reservoir) {
    return [
      breadcrumb([home, basinCrumb(reservoir.basin), { name: reservoirLabel(reservoir), path }]),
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
