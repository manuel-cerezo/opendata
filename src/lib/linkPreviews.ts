import type { ReservoirSnapshot } from "./api/embalses";
import { basinPath, fillPercent, formatVolume, groupByBasin } from "./embalses";
import { ISLAND_ZONES, islandPath, islandSummary, islandTitle } from "./islands";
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

type Volume = Parameters<typeof fillPercent>[0];

const percent = (volume: Volume) => `${Math.round(fillPercent(volume))} %`;
const volumes = ({ water, capacity }: Volume) => `${formatVolume(water)} de los ${formatVolume(capacity)} hm³ que caben`;

function reservoirPreviews({ totals, reservoirs, missingReservoirs = [] }: ReservoirSnapshot): LinkPreview[] {
  const knownBasins = new Set(reservoirs.map((r) => r.basin));
  const missingBasins = [...new Set(missingReservoirs.map((r) => r.basin))].filter((name) => !knownBasins.has(name));
  return [
    {
      path: "embalses",
      title: `Los embalses de España están al ${percent(totals)}`,
      description: `Guardan ${volumes(totals)}. Míralo por cuencas y embalse a embalse, con los datos de cada semana.`,
      image: "mapa.png",
    },
    ...groupByBasin(reservoirs).map((basin) => ({
      path: basinPath(basin.name).slice(1),
      title: `${basin.name}: embalses al ${percent(basin)}`,
      description: `Los embalses de la cuenca guardan ${volumes(basin)}. Míralos uno a uno.`,
      image: "embalses.png",
    })),
    ...ISLAND_ZONES.map((zone) => ({
      path: islandPath(zone).slice(1),
      title: islandTitle(zone),
      description: islandSummary(zone),
      image: "embalses.png",
    })),
    ...reservoirs.map((r) => ({
      path: `embalses/${r.slug}`,
      title: `${r.name} está al ${percent(r)}`,
      description: `El embalse guarda ${volumes(r)}. Compáralo con hace un año y con su media.`,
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
      title: `${r.name}: sin dato esta semana`,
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
    page(BASINS, "Todas las cuencas, en el teletexto", `El agua que guarda cada cuenca de España, en la página ${BASINS}.`),
    page(
      FULLEST,
      "Los embalses más llenos, en el teletexto",
      `Los que mejor van de España, en la página ${FULLEST}.`,
      "teletexto-llenos.png",
    ),
    page(
      EMPTIEST,
      "Los embalses más vacíos, en el teletexto",
      `Los que peor van de España, en la página ${EMPTIEST}.`,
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
    description: "Inflación, PIB, paro, población y vivienda: cómo van y cómo han ido, con datos del INE.",
    image: "indicadores.png",
  },
  {
    path: "europa",
    title: "España y la Unión Europea",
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
    path: "datasets",
    title: "Busca un conjunto de datos",
    description: "Los 90.000 conjuntos de datos públicos de datos.gob.es, por sector y formato.",
    image: "catalogo.png",
  },
  {
    path: "datos-gob-es",
    title: "datos.gob.es, en gráficos",
    description: "Quién publica los datos abiertos de España, de qué tratan y en qué formatos.",
    image: "catalogo.png",
  },
];

/** The pages whose preview isn't the one in index.html. */
export function linkPreviews(snapshot: ReservoirSnapshot): LinkPreview[] {
  return [...reservoirPreviews(snapshot), ...teletextPreviews(snapshot), ...SECTIONS];
}
