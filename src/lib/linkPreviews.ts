import type { ReservoirSnapshot } from "./api/embalses";
import { fillPercent, groupByBasin } from "./embalses";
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

/** The pages whose preview isn't the one in index.html. */
export function linkPreviews(snapshot: ReservoirSnapshot): LinkPreview[] {
  return teletextPreviews(snapshot);
}
