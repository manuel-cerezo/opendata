import type { BalearicSnapshot } from "./api/baleares";
import type { TenerifeWorks } from "./api/captaciones";
import type { CityReservoirs } from "./api/ceutaMelilla";
import { citySummary } from "./ceutaMelilla";
import type { GranCanariaDams } from "./api/presasGranCanaria";
import { damsSummary } from "./granCanaria";
import type { RainYear } from "./api/rainYear";
import { islandSummary, type IslandZone } from "./islands";
import { MAX_DESCRIPTION, periodText } from "./pagesSeo";
import { comparedWithNormal, formatLitres, islandRain, sinceText, stationOfIsland } from "./rainYear";
import { worksSummary } from "./tenerifeWorks";

/** What some island pages show besides their text. */
export interface IslandData {
  rain?: RainYear;
  balearic?: BalearicSnapshot;
  tenerife?: TenerifeWorks;
  /** The reservoirs of Ceuta and Melilla. */
  cities?: CityReservoirs;
  /** The dams of the Consejo Insular de Aguas de Gran Canaria. */
  granCanaria?: GranCanariaDams;
}

/**
 * The description of an island page: its own figure first (the reserves of
 * Baleares, the galleries and wells of Tenerife, the reservoirs of Ceuta and
 * Melilla, the dams of Gran Canaria, or the rain of its own gauge),
 * then what the page explains. The Canary average stands for no single island,
 * so La Palma, La Gomera and El Hierro keep the text of the page.
 */
export function islandDescription(zone: IslandZone, data: IslandData = {}): string {
  const figure = islandFigure(zone, data);
  if (!figure) return islandSummary(zone);
  const long = `${figure} De dónde sale su agua y quién publica sus reservas.`;
  return long.length <= MAX_DESCRIPTION ? long : `${figure} De dónde sale su agua.`;
}

function islandFigure(zone: IslandZone, { rain, balearic, tenerife, cities, granCanaria }: IslandData): string | null {
  if (zone.group === "baleares" && balearic) {
    const { month, total } = balearic.reserves;
    return `Las reservas de agua de las Islas Baleares estaban al ${Math.round(total)} % en ${periodText(month)}.`;
  }
  if (zone.slug === "tenerife" && tenerife) return worksSummary(tenerife)[0];
  const reservoirs = citySummary(cities, zone);
  if (reservoirs) return reservoirs;
  const dams = damsSummary(granCanaria, zone);
  if (dams) return dams;
  if (!rain) return null;
  const station = stationOfIsland(rain, zone);
  const own = zone.group !== "canarias" || (station?.rain != null && station.normal != null);
  const figure = own ? islandRain(rain, zone) : null;
  if (!figure || figure.figure.rain === null || figure.figure.normal === null) return null;
  const { rain: litres, normal } = figure.figure;
  return litres === 0
    ? `${sinceText(rain)} no ha llovido ${figure.where}.`
    : `${sinceText(rain)} han caído ${formatLitres(litres)} ${figure.where}, ${comparedWithNormal(litres, normal)}.`;
}
