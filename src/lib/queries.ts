import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { getDatasets, getDatasetById, sampleDatasets, type DatasetQuery } from "./api/datasets";
import { computeStats } from "./api/aggregations";
import { resolvePublisherNames } from "./api/organisms";
import { getIneSeries } from "./api/ine";
import { getMortgageSeries } from "./api/hipotecas";
import { getEurostatSeries } from "./api/eurostat";
import { getAffiliates, getRegisteredUnemployment, getUnemploymentMap } from "./api/paro";
import { getReservoirArchive, getReservoirHistory, getReservoirs } from "./api/embalses";
import { getRainForecast } from "./api/lluvia";
import { getReservoirShapes } from "./api/siluetas";
import { getWeeklyRain } from "./api/pluviometros";
import { getRainYear } from "./api/rainYear";
import { getWeeklyTemperature } from "./api/temperatura";
import { getRiverFlow } from "./api/rios";
import { getHydroPower } from "./api/hidraulica";
import { getElectricity } from "./api/electricidad";
import { getRoadDeaths } from "./api/trafico";
import { getHousingValues } from "./api/vivienda";
import { getWeeklyDeaths } from "./api/defunciones";
import { getOliveOilPrices } from "./api/aceite";
import { getBurnedArea } from "./api/incendios";
import { getKnownCrime } from "./api/criminalidad";
import { getBroadband } from "./api/bandaAncha";
import { getPadron, getPadronIndex, getPadronProvince } from "./api/padron";
import { getGroundwater } from "./api/subterraneas";
import { getScarcity } from "./api/escasez";
import { getBalearicReserves } from "./api/baleares";
import { getCanaryWater } from "./api/aguaCanarias";
import { getTenerifeWorks } from "./api/captaciones";
import { getCityReservoirs } from "./api/ceutaMelilla";
import { getGranCanariaDams } from "./api/presasGranCanaria";
import { getAirportPassengers } from "./api/aeropuertos";
import { getEarthquakes } from "./api/terremotos";
import { getCipajAds } from "./api/cipaj";
import { getCheapestStations, getFuelHistory, getFuelPrices } from "./api/carburantes";
import { EURO_GEOS, type EuroIndicator } from "@/constants/euroIndicators";

/** Key prefix of the long series that are not worth persisting (see main.tsx). */
export const RESERVOIR_HISTORY = "reservoir-history";
/** Los terremotos se consultan en directo: no se guardan en localStorage para no mostrar datos viejos. */
export const EARTHQUAKES = "earthquakes";
/** The outlines are a few hundred KB: the browser cache keeps them, not localStorage. */
export const RESERVOIR_SHAPES = "reservoir-shapes";
/** A price a day for every province: a few hundred KB, also left to the browser cache. */
export const FUEL_HISTORY = "fuel-history";
/** The search index and the municipalities of each province: up to 280 KB, for the browser cache too. */
export const PADRON_MUNICIPALITIES = "padron-municipalities";

/** Centralised query keys for cache consistency. */
export const queryKeys = {
  stats: (pages: number, pageSize: number) => ["stats", pages, pageSize] as const,
  datasets: (q: DatasetQuery) => ["datasets", q] as const,
  dataset: (id: string) => ["dataset", id] as const,
  publisherNames: (codes: string[]) => ["publisherNames", codes] as const,
  ineSeries: () => ["ine"] as const,
  mortgageSeries: () => ["mortgage"] as const,
  unemploymentMap: () => ["unemployment-map"] as const,
  registeredUnemployment: () => ["registered-unemployment"] as const,
  affiliates: () => ["affiliates"] as const,
  euroIndicator: (id: string) => ["euro", id] as const,
  reservoirs: () => ["reservoirs"] as const,
  rainForecast: () => ["rain-forecast"] as const,
  weeklyRain: () => ["weekly-rain"] as const,
  rainYear: () => ["rain-year"] as const,
  weeklyTemperature: () => ["weekly-temperature"] as const,
  riverFlow: () => ["river-flow"] as const,
  hydroPower: () => ["hydro-power"] as const,
  electricity: () => ["electricity"] as const,
  roadDeaths: () => ["road-deaths"] as const,
  housingValues: () => ["housing-values"] as const,
  weeklyDeaths: () => ["weekly-deaths"] as const,
  oliveOil: () => ["olive-oil"] as const,
  burnedArea: () => ["burned-area"] as const,
  knownCrime: () => ["known-crime"] as const,
  broadband: () => ["broadband"] as const,
  padron: () => ["padron"] as const,
  padronIndex: () => [PADRON_MUNICIPALITIES, "index"] as const,
  padronProvince: (code: string) => [PADRON_MUNICIPALITIES, code] as const,
  groundwater: () => ["groundwater"] as const,
  scarcity: () => ["scarcity"] as const,
  balearicReserves: () => ["balearic-reserves"] as const,
  tenerifeWorks: () => ["tenerife-works"] as const,
  canaryWater: () => ["canary-water"] as const,
  cityReservoirs: () => ["city-reservoirs"] as const,
  granCanariaDams: () => ["gran-canaria-dams"] as const,
  airports: () => ["airports"] as const,
  cipaj: () => ["cipaj"] as const,
  fuelPrices: () => ["fuel-prices"] as const,
  cheapestStations: () => ["cheapest-stations"] as const,
  fuelHistory: () => [FUEL_HISTORY] as const,
  earthquakes: () => [EARTHQUAKES] as const,
  reservoirHistory: (id: number) => [RESERVOIR_HISTORY, id] as const,
  reservoirArchive: () => [RESERVOIR_HISTORY, "all"] as const,
  reservoirShapes: () => [RESERVOIR_SHAPES] as const,
};

const TWO_MINUTES = 1000 * 60 * 2;
const THIRTY_MINUTES = 1000 * 60 * 30;
const ONE_HOUR = 1000 * 60 * 60;
const ONE_DAY = 1000 * 60 * 60 * 24;

export function useCatalogStats(pages = 10, pageSize = 50) {
  return useQuery({
    queryKey: queryKeys.stats(pages, pageSize),
    queryFn: async ({ signal }) => computeStats(await sampleDatasets({ pages, pageSize }, signal)),
    staleTime: ONE_HOUR,
  });
}

export function useDatasets(q: DatasetQuery) {
  return useQuery({
    queryKey: queryKeys.datasets(q),
    queryFn: ({ signal }) => getDatasets(q, signal),
    placeholderData: keepPreviousData,
    staleTime: THIRTY_MINUTES,
  });
}

export function useDataset(id: string | undefined) {
  return useQuery({
    queryKey: queryKeys.dataset(id ?? ""),
    queryFn: ({ signal }) => getDatasetById(id!, signal),
    enabled: Boolean(id),
    staleTime: ONE_HOUR,
  });
}

/**
 * Resolve DIR3 organism codes to human-readable names. Codes are sorted so the
 * cache key is stable regardless of input order.
 */
export function usePublisherNames(codes: string[]) {
  const unique = Array.from(new Set(codes.filter(Boolean))).sort();
  return useQuery({
    queryKey: queryKeys.publisherNames(unique),
    queryFn: ({ signal }) => resolvePublisherNames(unique, signal),
    enabled: unique.length > 0,
    staleTime: ONE_DAY,
  });
}

/** Every curated INE series (static file refreshed by CI). */
export const ineQuery = queryOptions({
  queryKey: queryKeys.ineSeries(),
  queryFn: ({ signal }) => getIneSeries(signal),
  staleTime: THIRTY_MINUTES,
});

export function useIneSeries() {
  return useQuery(ineQuery);
}

/** The Euríbor and the average rate of the mortgages, from the Banco de España (static file refreshed by CI). */
export const mortgageQuery = queryOptions({
  queryKey: queryKeys.mortgageSeries(),
  queryFn: ({ signal }) => getMortgageSeries(signal),
  staleTime: THIRTY_MINUTES,
});

export function useMortgageSeries() {
  return useQuery(mortgageQuery);
}

/** Latest unemployment rate of every province (static file refreshed by CI). */
export const unemploymentMapQuery = queryOptions({
  queryKey: queryKeys.unemploymentMap(),
  queryFn: ({ signal }) => getUnemploymentMap(signal),
  staleTime: THIRTY_MINUTES,
});

export function useUnemploymentMap() {
  return useQuery(unemploymentMapQuery);
}

/** Registered unemployment of every month and province, from the SEPE (static file refreshed by CI). */
export const registeredUnemploymentQuery = queryOptions({
  queryKey: queryKeys.registeredUnemployment(),
  queryFn: ({ signal }) => getRegisteredUnemployment(signal),
  staleTime: THIRTY_MINUTES,
});

export function useRegisteredUnemployment() {
  return useQuery(registeredUnemploymentQuery);
}

/** Affiliates to the Social Security of every month and province (static file refreshed by CI, OD-55). */
export const affiliatesQuery = queryOptions({
  queryKey: queryKeys.affiliates(),
  queryFn: ({ signal }) => getAffiliates(signal),
  staleTime: THIRTY_MINUTES,
});

export function useAffiliates() {
  return useQuery(affiliatesQuery);
}

/** Fetch a Eurostat indicator for every geo (España + UE-27) in parallel. */
export function useEuroIndicator(indicator: EuroIndicator) {
  return useQuery({
    queryKey: queryKeys.euroIndicator(indicator.id),
    queryFn: ({ signal }) =>
      Promise.all(
        EURO_GEOS.map((geo) =>
          getEurostatSeries(
            indicator.dataset,
            { ...indicator.params, geo: geo.code },
            indicator.lastN,
            signal,
          ),
        ),
      ),
    staleTime: ONE_DAY,
  });
}

/** Latest weekly bulletin for every reservoir (static file refreshed by CI). */
export const reservoirsQuery = queryOptions({
  queryKey: queryKeys.reservoirs(),
  queryFn: ({ signal }) => getReservoirs(signal),
  staleTime: THIRTY_MINUTES,
});

export function useReservoirs() {
  return useQuery(reservoirsQuery);
}

/** Rain expected this week, straight from Open-Meteo. */
export function useRainForecast() {
  return useQuery({
    queryKey: queryKeys.rainForecast(),
    queryFn: ({ signal }) => getRainForecast(signal),
    staleTime: ONE_HOUR,
  });
}

/** Rain measured last week at the gauges of the MITECO (static file refreshed by CI). */
export const weeklyRainQuery = queryOptions({
  queryKey: queryKeys.weeklyRain(),
  queryFn: ({ signal }) => getWeeklyRain(signal),
  staleTime: THIRTY_MINUTES,
});

export function useWeeklyRain() {
  return useQuery(weeklyRainQuery);
}

/** Temperature of the last week in each capital, from AEMET (static file refreshed by CI, OD-50). */
export const weeklyTemperatureQuery = queryOptions({
  queryKey: queryKeys.weeklyTemperature(),
  queryFn: ({ signal }) => getWeeklyTemperature(signal),
  staleTime: THIRTY_MINUTES,
});

export function useWeeklyTemperature() {
  return useQuery(weeklyTemperatureQuery);
}

/** Rain since 1 October at the gauges of the MITECO (static file refreshed by CI). */
export const rainYearQuery = queryOptions({
  queryKey: queryKeys.rainYear(),
  queryFn: ({ signal }) => getRainYear(signal),
  staleTime: THIRTY_MINUTES,
});

export function useRainYear() {
  return useQuery(rainYearQuery);
}

/** Flow of the rivers in the last bulletin of the MITECO (static file refreshed by CI). */
export const riverFlowQuery = queryOptions({
  queryKey: queryKeys.riverFlow(),
  queryFn: ({ signal }) => getRiverFlow(signal),
  staleTime: THIRTY_MINUTES,
});

export function useRiverFlow() {
  return useQuery(riverFlowQuery);
}

/** Electricity from hydro power plants, from Red Eléctrica (static file refreshed by CI). */
export const hydroQuery = queryOptions({
  queryKey: queryKeys.hydroPower(),
  queryFn: ({ signal }) => getHydroPower(signal),
  staleTime: THIRTY_MINUTES,
});

export function useHydroPower() {
  return useQuery(hydroQuery);
}

/** Electricity of each source and demand, from Red Eléctrica (static file refreshed by CI). */
export const electricityQuery = queryOptions({
  queryKey: queryKeys.electricity(),
  queryFn: ({ signal }) => getElectricity(signal),
  staleTime: THIRTY_MINUTES,
});

export function useElectricity() {
  return useQuery(electricityQuery);
}

/** People dead on the roads, from the DGT (static file refreshed by CI, OD-61). */
export const roadDeathsQuery = queryOptions({
  queryKey: queryKeys.roadDeaths(),
  queryFn: ({ signal }) => getRoadDeaths(signal),
  staleTime: THIRTY_MINUTES,
});

export function useRoadDeaths() {
  return useQuery(roadDeathsQuery);
}

/** The appraised value of housing in every province and quarter (static file refreshed by CI, OD-65). */
export const housingValuesQuery = queryOptions({
  queryKey: queryKeys.housingValues(),
  queryFn: ({ signal }) => getHousingValues(signal),
  staleTime: THIRTY_MINUTES,
});

export function useHousingValues() {
  return useQuery(housingValuesQuery);
}

/** The deaths of each week in Spain and every community, from the INE (static file refreshed by CI, OD-54). */
export const weeklyDeathsQuery = queryOptions({
  queryKey: queryKeys.weeklyDeaths(),
  queryFn: ({ signal }) => getWeeklyDeaths(signal),
  staleTime: THIRTY_MINUTES,
});

export function useWeeklyDeaths() {
  return useQuery(weeklyDeathsQuery);
}

/** The price of olive oil at the mill, from the European Commission (static file refreshed by CI, OD-64). */
export const oliveOilQuery = queryOptions({
  queryKey: queryKeys.oliveOil(),
  queryFn: ({ signal }) => getOliveOilPrices(signal),
  staleTime: THIRTY_MINUTES,
});

export function useOliveOil() {
  return useQuery(oliveOilQuery);
}

/** The lines of fixed broadband, from the CNMC (static file refreshed by CI, OD-66). */
export const broadbandQuery = queryOptions({
  queryKey: queryKeys.broadband(),
  queryFn: ({ signal }) => getBroadband(signal),
  staleTime: THIRTY_MINUTES,
});

export function useBroadband() {
  return useQuery(broadbandQuery);
}

/** The area burned in Spain, from EFFIS (static file refreshed by CI, OD-58). */
export const burnedAreaQuery = queryOptions({
  queryKey: queryKeys.burnedArea(),
  queryFn: ({ signal }) => getBurnedArea(signal),
  staleTime: THIRTY_MINUTES,
});

export function useBurnedArea() {
  return useQuery(burnedAreaQuery);
}

/** The padrón: Spain, the provinces and the largest municipalities (static file refreshed yearly by CI, OD-80). */
export const padronQuery = queryOptions({
  queryKey: queryKeys.padron(),
  queryFn: ({ signal }) => getPadron(signal),
  staleTime: ONE_DAY,
});

export function usePadron() {
  return useQuery(padronQuery);
}

/** Every municipality of a province, year by year. */
export const padronProvinceQuery = (code: string) =>
  queryOptions({
    queryKey: queryKeys.padronProvince(code),
    queryFn: ({ signal }) => getPadronProvince(code, signal),
    staleTime: ONE_DAY,
  });

export function usePadronProvince(code: string | undefined) {
  return useQuery({ ...padronProvinceQuery(code ?? ""), enabled: Boolean(code) });
}

/** The names of every municipality, only once somebody is going to search. */
export function usePadronIndex(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.padronIndex(),
    queryFn: ({ signal }) => getPadronIndex(signal),
    staleTime: ONE_DAY,
    enabled,
  });
}

/** The offences known to the police, from the Ministerio del Interior (static file refreshed by CI, OD-62). */
export const knownCrimeQuery = queryOptions({
  queryKey: queryKeys.knownCrime(),
  queryFn: ({ signal }) => getKnownCrime(signal),
  staleTime: THIRTY_MINUTES,
});

export function useKnownCrime() {
  return useQuery(knownCrimeQuery);
}

/** State of the aquifers in the last monthly update of the MITECO (static file refreshed by CI). */
export const groundwaterQuery = queryOptions({
  queryKey: queryKeys.groundwater(),
  queryFn: ({ signal }) => getGroundwater(signal),
  staleTime: THIRTY_MINUTES,
});

export function useGroundwater() {
  return useQuery(groundwaterQuery);
}

/** Scarcity scenarios of the last monthly report of the drought observatory (static file refreshed by CI). */
export const scarcityQuery = queryOptions({
  queryKey: queryKeys.scarcity(),
  queryFn: ({ signal }) => getScarcity(signal),
  staleTime: THIRTY_MINUTES,
});

export function useScarcity() {
  return useQuery(scarcityQuery);
}

/** Island figures stay separate from the mainland bulletin. */
export const balearicReservesQuery = queryOptions({
  queryKey: queryKeys.balearicReserves(),
  queryFn: ({ signal }) => getBalearicReserves(signal),
  staleTime: THIRTY_MINUTES,
});

export function useBalearicReserves() {
  return useQuery(balearicReservesQuery);
}

/** The reservoirs of Ceuta and Melilla, read once a day from the SAIH Guadalquivir (static file refreshed by CI). */
export const cityReservoirsQuery = queryOptions({
  queryKey: queryKeys.cityReservoirs(),
  queryFn: ({ signal }) => getCityReservoirs(signal),
  staleTime: THIRTY_MINUTES,
});

export function useCityReservoirs(enabled = true) {
  return useQuery({ ...cityReservoirsQuery, enabled });
}

/** The dams of the Consejo Insular de Aguas de Gran Canaria, at the end of each month (static file refreshed by CI). */
export const granCanariaDamsQuery = queryOptions({
  queryKey: queryKeys.granCanariaDams(),
  queryFn: ({ signal }) => getGranCanariaDams(signal),
  staleTime: THIRTY_MINUTES,
});

export function useGranCanariaDams(enabled = true) {
  return useQuery({ ...granCanariaDamsQuery, enabled });
}

/** Galleries, wells and springs of Tenerife (static file refreshed monthly by CI). */
export const tenerifeWorksQuery = queryOptions({
  queryKey: queryKeys.tenerifeWorks(),
  queryFn: ({ signal }) => getTenerifeWorks(signal),
  staleTime: ONE_DAY,
});

export function useTenerifeWorks() {
  return useQuery(tenerifeWorksQuery);
}

/** Desalinated and reclaimed water of each Canary island (static file, refreshed by hand once a year). */
export const canaryWaterQuery = queryOptions({
  queryKey: queryKeys.canaryWater(),
  queryFn: ({ signal }) => getCanaryWater(signal),
  staleTime: ONE_DAY,
});

export function useCanaryWater(enabled = true) {
  return useQuery({ ...canaryWaterQuery, enabled });
}

/** Passengers of each airport in the last complete month at Eurostat (static file refreshed monthly by CI). */
export const airportsQuery = queryOptions({
  queryKey: queryKeys.airports(),
  queryFn: ({ signal }) => getAirportPassengers(signal),
  staleTime: ONE_DAY,
});

export function useAirports() {
  return useQuery(airportsQuery);
}

/** Anuncios del CIPAJ de Zaragoza (static file refreshed by CI, see scripts/actualizar-cipaj.mjs). */
export const cipajQuery = queryOptions({
  queryKey: queryKeys.cipaj(),
  queryFn: ({ signal }) => getCipajAds(signal),
  staleTime: ONE_DAY,
});

/** Terremotos recientes del IGN, en directo y con respaldo guardado si falla la conexión. */
export const earthquakesQuery = queryOptions({
  queryKey: queryKeys.earthquakes(),
  queryFn: ({ signal }) => getEarthquakes(signal),
  staleTime: TWO_MINUTES,
  refetchInterval: TWO_MINUTES,
});

export function useEarthquakes() {
  return useQuery(earthquakesQuery);
}

/** Weekly series of one reservoir since 1988, straight from the MITECO service. */
export function useReservoirHistory(id: number) {
  return useQuery({
    queryKey: queryKeys.reservoirHistory(id),
    queryFn: ({ signal }) => getReservoirHistory(id, signal),
    staleTime: ONE_DAY,
  });
}

/** Spain and every basin since 1988 (static file refreshed by CI with the bulletin). */
export const reservoirArchiveQuery = queryOptions({
  queryKey: queryKeys.reservoirArchive(),
  queryFn: ({ signal }) => getReservoirArchive(signal),
  staleTime: THIRTY_MINUTES,
});

export function useReservoirArchive() {
  return useQuery(reservoirArchiveQuery);
}

/** Outline of every reservoir, from the MITECO inventory (static file, see scripts/generar-siluetas.mjs). */
export const reservoirShapesQuery = queryOptions({
  queryKey: queryKeys.reservoirShapes(),
  queryFn: ({ signal }) => getReservoirShapes(signal),
  staleTime: ONE_DAY,
});

export function useReservoirShapes() {
  return useQuery(reservoirShapesQuery);
}

/** Average price of petrol and diesel by province today (static file refreshed daily by CI). */
export const fuelPricesQuery = queryOptions({
  queryKey: queryKeys.fuelPrices(),
  queryFn: ({ signal }) => getFuelPrices(signal),
  staleTime: THIRTY_MINUTES,
});

export function useFuelPrices() {
  return useQuery(fuelPricesQuery);
}

/** The cheapest stations of each province today, for the page of each province. */
export const cheapestStationsQuery = queryOptions({
  queryKey: queryKeys.cheapestStations(),
  queryFn: ({ signal }) => getCheapestStations(signal),
  staleTime: THIRTY_MINUTES,
});

export function useCheapestStations() {
  return useQuery(cheapestStationsQuery);
}

/** One average a day for Spain and every province, for the charts. */
export const fuelHistoryQuery = queryOptions({
  queryKey: queryKeys.fuelHistory(),
  queryFn: ({ signal }) => getFuelHistory(signal),
  staleTime: THIRTY_MINUTES,
});

export function useFuelHistory() {
  return useQuery(fuelHistoryQuery);
}
