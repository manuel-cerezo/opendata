import type { QueryClient } from "@tanstack/react-query";
import {
  affiliatesQuery,
  airportsQuery,
  earthquakesQuery,
  fuelPricesQuery,
  registeredUnemploymentQuery,
  reservoirsQuery,
  riverFlowQuery,
  unemploymentMapQuery,
  weeklyRainQuery,
  weeklyTemperatureQuery,
} from "./queries";

/** Each layer of the map on the home page, with a shorter label for the buttons on phones. */
export const LAYERS = {
  agua: ["Agua embalsada", "Agua"],
  paro: ["Paro", "Paro"],
  carburantes: ["Gasolina y diésel", "Gasolina"],
  lluvia: ["Lluvia de la semana", "Lluvia"],
  temperatura: ["Temperatura de la semana", "Grados"],
  rios: ["Caudal de los ríos", "Ríos"],
  aeropuertos: ["Pasajeros de avión", "Aviones"],
  terremotos: ["Terremotos recientes", "Sismos"],
} as const;

export type Layer = keyof typeof LAYERS;

/** The layer without `?capa=`, the one drawn in the prerendered page. */
export const DEFAULT_LAYER: Layer = "agua";

/**
 * Element of the prerendered home page after the map, its legend, its buttons and the
 * layer of ?capa=: the browser doesn't paint the page until it has read that far.
 */
export const MAP_READY_ID = "mapa-completo";

/** The layers that `?capa=` chooses. */
export const OTHER_LAYERS = (Object.keys(LAYERS) as Layer[]).filter((key) => key !== DEFAULT_LAYER);

/** The layer of `?capa=`, or the default one for anything else. */
export function layerOf(capa: string | null): Layer {
  return capa !== null && Object.hasOwn(LAYERS, capa) ? (capa as Layer) : DEFAULT_LAYER;
}

/** Fetches the file each layer draws, to have it before drawing (see routes.tsx and HomePage). */
export const prefetchLayer: Record<Layer, (client: QueryClient) => Promise<void>> = {
  agua: (client) => client.prefetchQuery(reservoirsQuery),
  // The registered unemployment of the month, the rate of the EPA at a click, and the affiliates of the legend.
  paro: (client) =>
    Promise.all([
      client.prefetchQuery(registeredUnemploymentQuery),
      client.prefetchQuery(unemploymentMapQuery),
      client.prefetchQuery(affiliatesQuery),
    ]).then(() => {}),
  carburantes: (client) => client.prefetchQuery(fuelPricesQuery),
  lluvia: (client) => client.prefetchQuery(weeklyRainQuery),
  temperatura: (client) => client.prefetchQuery(weeklyTemperatureQuery),
  rios: (client) => client.prefetchQuery(riverFlowQuery),
  aeropuertos: (client) => client.prefetchQuery(airportsQuery),
  terremotos: (client) => client.prefetchQuery(earthquakesQuery),
};
