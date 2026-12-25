import type { FuelPrices } from "./api/carburantes";
import type { MortgageSeries } from "./api/hipotecas";
import type { Electricity } from "./api/electricidad";
import type { ReservoirSnapshot } from "./api/embalses";
import type { Affiliates, RegisteredUnemployment, UnemploymentMap } from "./api/paro";
import type { RoadDeaths } from "./api/trafico";
import type { HousingValues } from "./api/vivienda";
import type { Padron } from "./api/padron";
import { FUEL_PATH, fuelProvinceDescription, fuelProvincePath, fuelProvinces, fuelProvinceTitle, fuelSpainDescription, fuelSpainTitle } from "./carburantes";
import { ELECTRICITY_PATH, electricityDescription, electricityTitle } from "./electricidad";
import { basinChanges, basinPath, fillPercent, groupByBasin } from "./embalses";
import { basinDescription, basinTitle, provinceDescription, provinceTitle, reservoirDescription, reservoirLabel, reservoirTitle, spainDescription, spainTitle } from "./embalsesSeo";
import { ISLAND_ZONES, islandPath, islandSeoTitle, islandSummary } from "./islands";
import { CIPAJ_PATH } from "./cipaj";
import { EURIBOR_PATH, euriborDescription, euriborTitle } from "./hipotecas";
import { PARO_PATH, paroProvinceDescription, paroProvincePath, paroProvinceTitle, paroSpainDescription, paroSpainTitle, unemploymentProvinces } from "./paro";
import { PADRON_PATH, padronDescription, padronProvinceDescription, padronProvincePath, padronProvinces, padronProvinceTitle, padronTitle } from "./padron";
import { groupByProvince, provincePath } from "./provincias";
import { TRAFFIC_PATH, trafficDescription, trafficTitle } from "./trafico";
import { registeredFigures } from "./unemployment";
import { HOUSING_PATH, housingDescription, housingTitle } from "./vivienda";
import type { WeeklyDeaths } from "./api/defunciones";
import { DEATHS_PATH, deathsDescription, deathsTitle } from "./defunciones";
import type { OliveOilPrices } from "./api/aceite";
import { OIL_PATH, oilDescription, oilTitle } from "./aceite";
import type { Broadband } from "./api/bandaAncha";
import { BROADBAND_PATH, broadbandDescription, broadbandTitle } from "./bandaAncha";
import type { BurnedArea } from "./api/incendios";
import type { KnownCrime } from "./api/criminalidad";
import { CRIME_PATH, crimeDescription, crimeTitle } from "./criminalidad";
import { FIRES_PATH, firesDescription, firesTitle } from "./incendios";
import { BASINS, EMPTIEST, FIRST_BASIN, FRONT, FULLEST, RAIN } from "./teletext";

/** What a social network shows when someone shares a link. */
export interface LinkPreview {
  /** Of the page, without the leading slash. */
  path: string;
  title: string;
  description: string;
  /** One of public/og, made by scripts/generar-miniaturas.mjs. */
  image: string;
}

const percent = (volume: Parameters<typeof fillPercent>[0]) => `${Math.round(fillPercent(volume))} %`;

function reservoirPreviews({ totals, date, reservoirs, missingReservoirs = [] }: ReservoirSnapshot): LinkPreview[] {
  const knownBasins = new Set(reservoirs.map((r) => r.basin));
  const missingBasins = [...new Set(missingReservoirs.map((r) => r.basin))].filter((name) => !knownBasins.has(name));
  return [
    {
      path: "embalses",
      title: spainTitle(totals),
      description: spainDescription({ date, totals }),
      image: "mapa.png",
    },
    ...groupByBasin(reservoirs).map((basin) => ({
      path: basinPath(basin.name).slice(1),
      title: basinTitle(basin.name, basin),
      description: basinDescription({ ...basin, ...basinChanges(basin), date }),
      image: "embalses.png",
    })),
    ...groupByProvince(reservoirs).map((province) => ({
      path: provincePath(province.name).slice(1),
      title: provinceTitle(province.name, province),
      description: provinceDescription({
        ...province,
        ...basinChanges(province),
        count: province.reservoirs.length,
        date,
      }),
      image: "embalses.png",
    })),
    ...ISLAND_ZONES.map((zone) => ({
      path: islandPath(zone).slice(1),
      title: islandSeoTitle(zone),
      description: islandSummary(zone),
      image: "embalses.png",
    })),
    ...reservoirs.map((r) => ({
      path: `embalses/${r.slug}`,
      title: reservoirTitle(r),
      description: reservoirDescription(r, date),
      image: "embalses.png",
    })),
    ...missingBasins.map((name) => ({
      path: basinPath(name).slice(1),
      title: `${name}: sin dato esta semana`,
      description: "No hay lecturas de esta cuenca en los datos del boletín de esta semana. No significa que sus embalses estén vacíos.",
      image: "embalses.png",
    })),
    ...missingReservoirs.map((r) => ({
      path: `embalses/${r.slug}`,
      title: `${reservoirLabel(r)}: sin dato esta semana`,
      description: "No aparece una lectura de este embalse en los datos del boletín de esta semana. Consulta su historia y su cuenca.",
      image: "embalses.png",
    })),
  ];
}

function teletextPreviews(snapshot: ReservoirSnapshot): LinkPreview[] {
  const front = {
    title: "Los embalses de España, en el teletexto",
    description: "Cuánta agua queda, página a página y como en la tele de toda la vida. Empieza por la 200.",
    image: "teletexto.png",
  };
  const page = (number: number, title: string, description: string, image = front.image): LinkPreview => ({
    path: `embalses/teletexto/${number}`,
    title,
    description,
    image,
  });
  return [
    { path: "embalses/teletexto", ...front },
    page(FRONT, front.title, front.description),
    ...groupByBasin(snapshot.reservoirs).map((basin, i) =>
      page(
        FIRST_BASIN + i,
        `${basin.name}, en el teletexto`,
        `Los embalses de la cuenca están al ${percent(basin)}. Míralos uno a uno en la página ${FIRST_BASIN + i}.`,
      ),
    ),
    page(BASINS, "Todas las cuencas, en el teletexto", `El agua que guarda cada cuenca de España, en la página ${BASINS} del teletexto, como en la tele de toda la vida.`),
    page(
      FULLEST,
      "Los embalses más llenos, en el teletexto",
      `Los embalses de España que mejor van, en la página ${FULLEST} del teletexto, como en la tele de toda la vida.`,
      "teletexto-llenos.png",
    ),
    page(
      EMPTIEST,
      "Los embalses más vacíos, en el teletexto",
      `Los embalses de España que peor van, en la página ${EMPTIEST} del teletexto, como en la tele de toda la vida.`,
      "teletexto-vacios.png",
    ),
    page(
      RAIN,
      "¿Dónde lloverá esta semana?",
      `La previsión del tiempo en el teletexto, como en la tele de toda la vida: página ${RAIN}.`,
      "teletexto-lluvia.png",
    ),
  ];
}

const SECTIONS: LinkPreview[] = [
  {
    path: "privacidad",
    title: "Privacidad y estadísticas",
    description: "Cómo mide OpenData las visitas y qué datos utiliza para sus estadísticas.",
    image: "mapa.png",
  },
  {
    path: "indicadores",
    title: "Los números de España",
    description: "Inflación, PIB, paro, población, defunciones, vivienda, hipotecas y turismo: cómo van y cómo han ido, con datos del INE y del Banco de España.",
    image: "indicadores.png",
  },
  {
    path: "europa",
    title: "España frente a la Unión Europea",
    description: "Paro, inflación y PIB de España frente a la media de los Veintisiete, con datos de Eurostat.",
    image: "europa.png",
  },
  {
    path: "elecciones",
    title: "Elecciones generales en España",
    description: "Dónde están los resultados oficiales de cada elección, de 1996 a 2026.",
    image: "elecciones.png",
  },
  {
    path: "catalogo",
    title: "El catálogo de datos abiertos de España",
    description: "Busca entre los 90.000 conjuntos de datos públicos de datos.gob.es.",
    image: "catalogo.png",
  },
  {
    path: "mcp",
    title: "Datos de España para asistentes de IA",
    description: "Pregunta a Claude, ChatGPT u otro asistente por los embalses, la gasolina o el paro, con datos oficiales. Gratis, sin clave ni cuenta.",
    image: "catalogo.png",
  },
  {
    path: "datasets",
    title: "Busca un conjunto de datos",
    description: "Los 90.000 conjuntos de datos públicos de datos.gob.es, por sector y formato.",
    image: "catalogo.png",
  },
  {
    // The only record of the catalogue that is prerendered and indexed (OD-77).
    path: CIPAJ_PATH,
    title: "Anuncios del CIPAJ de Zaragoza",
    description: "Los anuncios para jóvenes del CIPAJ (Info Joven), desde los datos abiertos del Ayuntamiento de Zaragoza, y dónde buscarlos.",
    image: "catalogo.png",
  },
  {
    path: "datos-gob-es",
    title: "datos.gob.es, en gráficos",
    description: "Quién publica los datos abiertos de España, de qué tratan y en qué formatos.",
    image: "catalogo.png",
  },
];

/** The prices of petrol and diesel, in Spain and in each province (OD-53). */
function fuelPreviews(fuel: FuelPrices): LinkPreview[] {
  return [
    {
      path: FUEL_PATH.slice(1),
      title: fuelSpainTitle(fuel.date),
      description: fuelSpainDescription(fuel),
      image: "carburantes.png",
    },
    ...fuelProvinces(fuel).map((p) => ({
      path: fuelProvincePath(p.name).slice(1),
      title: fuelProvinceTitle(p.name, p.prices, fuel.date),
      description: fuelProvinceDescription(p.name, p.prices, fuel.date),
      image: "carburantes.png",
    })),
  ];
}

/** The Euríbor and the average rate of the mortgages (OD-51). */
const euriborPreview = (mortgage: MortgageSeries): LinkPreview => ({
  path: EURIBOR_PATH.slice(1),
  title: euriborTitle(mortgage),
  description: euriborDescription(mortgage),
  image: "euribor.png",
});

/** Where the electricity comes from, week by week (OD-47). */
const electricityPreview = (data: Electricity): LinkPreview => ({
  path: ELECTRICITY_PATH.slice(1),
  title: electricityTitle(data),
  description: electricityDescription(data),
  image: "electricidad.png",
});

/** The unemployment of Spain and of each province, every month (OD-49). */
function paroPreviews({ registered, rates }: Unemployment): LinkPreview[] {
  const spain = registeredFigures(registered.months, registered.spain);
  if (!spain) return [];
  return [
    { path: PARO_PATH.slice(1), title: paroSpainTitle(spain.month), description: paroSpainDescription(spain), image: "paro.png" },
    ...unemploymentProvinces(registered, rates).map((p) => ({
      path: paroProvincePath(p.name).slice(1),
      title: paroProvinceTitle(p.name, p.figures),
      description: paroProvinceDescription(p.name, p.figures, p.rate),
      image: "paro.png",
    })),
  ];
}

/** The dead on the roads (OD-61). */
const trafficPreview = (data: RoadDeaths): LinkPreview => ({
  path: TRAFFIC_PATH.slice(1),
  title: trafficTitle(data),
  description: trafficDescription(data),
  image: "trafico.png",
});

/** The appraised value of housing (OD-65). */
const housingPreview = (data: HousingValues): LinkPreview => ({
  path: HOUSING_PATH.slice(1),
  title: housingTitle(data),
  description: housingDescription(data),
  image: "vivienda.png",
});

/** The deaths of each week (OD-54). */
const deathsPreview = (data: WeeklyDeaths): LinkPreview => ({
  path: DEATHS_PATH.slice(1),
  title: deathsTitle,
  description: deathsDescription(data),
  image: "defunciones.png",
});

/** The price of olive oil at the mill (OD-64). */
const oilPreview = (data: OliveOilPrices): LinkPreview => ({
  path: OIL_PATH.slice(1),
  title: oilTitle,
  description: oilDescription(data),
  image: "aceite.png",
});

/** The lines of fixed broadband by technology (OD-66). */
const broadbandPreview = (data: Broadband): LinkPreview => ({
  path: BROADBAND_PATH.slice(1),
  title: broadbandTitle,
  description: broadbandDescription(data),
  image: "banda-ancha.png",
});

/** The area burned in Spain (OD-58). */
const firesPreview = (data: BurnedArea): LinkPreview => ({
  path: FIRES_PATH.slice(1),
  title: firesTitle,
  description: firesDescription(data),
  image: "incendios.png",
});

/**
 * The people of every municipality: the search and a page per province (OD-80).
 */
const padronPreviews = (data: Padron): LinkPreview[] => [
  { path: PADRON_PATH.slice(1), title: padronTitle(data), description: padronDescription(data), image: "padron.png" },
  ...padronProvinces(data).map((p) => ({
    path: padronProvincePath(p.name).slice(1),
    title: padronProvinceTitle(p.name, p, data.years.at(-1)!),
    description: padronProvinceDescription(p.name, p, data.years),
    image: "padron.png",
  })),
];

/** The offences known to the police (OD-62). */
const crimePreview = (data: KnownCrime): LinkPreview => ({
  path: CRIME_PATH.slice(1),
  title: crimeTitle,
  description: crimeDescription(data),
  image: "criminalidad.png",
});

export interface Unemployment {
  registered: RegisteredUnemployment;
  rates?: UnemploymentMap;
  /** Affiliates to the Social Security (OD-55). */
  affiliates?: Affiliates;
}

/** The pages whose preview isn't the one in index.html. */
export function linkPreviews(
  snapshot: ReservoirSnapshot,
  fuel?: FuelPrices,
  mortgage?: MortgageSeries,
  electricity?: Electricity,
  unemployment?: Unemployment,
  roadDeaths?: RoadDeaths,
  housing?: HousingValues,
  deaths?: WeeklyDeaths,
  oliveOil?: OliveOilPrices,
  broadband?: Broadband,
  burnedArea?: BurnedArea,
  padron?: Padron,
  knownCrime?: KnownCrime,
): LinkPreview[] {
  return [
    ...reservoirPreviews(snapshot),
    ...teletextPreviews(snapshot),
    ...(fuel ? fuelPreviews(fuel) : []),
    ...(mortgage ? [euriborPreview(mortgage)] : []),
    ...(electricity ? [electricityPreview(electricity)] : []),
    ...(unemployment ? paroPreviews(unemployment) : []),
    ...(roadDeaths ? [trafficPreview(roadDeaths)] : []),
    ...(housing ? [housingPreview(housing)] : []),
    ...(deaths ? [deathsPreview(deaths)] : []),
    ...(oliveOil ? [oilPreview(oliveOil)] : []),
    ...(broadband ? [broadbandPreview(broadband)] : []),
    ...(burnedArea ? [firesPreview(burnedArea)] : []),
    ...(padron ? padronPreviews(padron) : []),
    ...(knownCrime ? [crimePreview(knownCrime)] : []),
    ...SECTIONS,
  ];
}
