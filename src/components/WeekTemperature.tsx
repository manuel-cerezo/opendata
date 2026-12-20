import { Link } from "react-router-dom";
import { temperatureSource } from "@/components/map/TemperatureLayer";
import { PROVINCES } from "@/constants/provinces";
import type { TemperaturePlace, WeeklyTemperature } from "@/lib/api/temperatura";
import { provinceSlug } from "@/lib/provincias";
import { useWeeklyTemperature } from "@/lib/queries";
import {
  compareTemperature,
  formatTemp,
  placesOfBasin,
  placeSentence,
  shortComparison,
  TEMPERATURE_MAP_PATH,
  temperatureColor,
  temperatureWeek,
} from "@/lib/temperature";

const LINK = "font-semibold text-accent underline underline-offset-3";

/** The capital of a province, by the name of the province in the pages of provinces. */
export function placeOfProvince(data: WeeklyTemperature, province: string): TemperaturePlace | undefined {
  const code = PROVINCES.find((p) => provinceSlug(p.name) === provinceSlug(province))?.code;
  return code ? data.places.find((p) => p.code === code) : undefined;
}

/** An airport is by the sea and low: it doesn't tell the inland or the summits. */
const atAirport = (place: TemperaturePlace) => /aeropuerto/i.test(place.station);

/**
 * The temperature of the last week in the capitals of a basin, or in an island, Ceuta or
 * Melilla, against the usual of those dates (OD-50). Nothing when there is no data.
 */
export function WeekTemperature({ basin }: { basin: string }) {
  const { data } = useWeeklyTemperature();
  // Not essential: without the file the page goes on as before.
  if (!data) return null;
  const places = placesOfBasin(data, basin);
  if (places.length === 0) return null;
  const [only] = places;

  return (
    <section className="mt-10">
      <h2 className="text-2xl text-foreground">La temperatura de la semana</h2>
      {places.length === 1 ? (
        <p className="mt-1 max-w-2xl text-muted">
          <Dot place={only} />
          {placeSentence(data, only)} {compareTemperature(only)}
          {atAirport(only) && " La estación está en el aeropuerto, junto al mar: no dice cómo fue en el interior ni en las cumbres."}
        </p>
      ) : (
        <>
          <p className="mt-1 max-w-2xl text-muted">
            Temperatura media {temperatureWeek(data)} en las capitales de provincia de la cuenca, frente a lo normal de
            esos días.
          </p>
          <ul className="mt-3 max-w-2xl space-y-2">
            {places.map((p) => (
              <li key={p.id}>
                <Dot place={p} />
                <strong className="font-semibold">{p.name}</strong>: {formatTemp(p.temp!)}, {shortComparison(p)}.
              </li>
            ))}
          </ul>
        </>
      )}
      <p className="mt-3 max-w-2xl text-xs leading-relaxed text-muted">
        {temperatureSource(data)}{" "}
        <Link to={TEMPERATURE_MAP_PATH} className="underline underline-offset-2 hover:text-accent">
          Ver el mapa de toda España
        </Link>
        .
      </p>
    </section>
  );
}

/** The temperature of the last week in the capital of a province, in one paragraph. */
export function ProvinceTemperature({ province }: { province: string }) {
  const { data } = useWeeklyTemperature();
  const place = data && placeOfProvince(data, province);
  if (!data || !place || place.temp === null) return null;
  return (
    <p className="mt-6 max-w-2xl">
      <Dot place={place} />
      {placeSentence(data, place)} {compareTemperature(place)} Con datos de AEMET, en su{" "}
      <Link to={TEMPERATURE_MAP_PATH} className={LINK}>
        mapa de la temperatura
      </Link>
      .
    </p>
  );
}

function Dot({ place }: { place: TemperaturePlace }) {
  return (
    <svg viewBox="0 0 14 14" className="mr-1.5 inline-block w-3 -translate-y-px align-middle" aria-hidden="true">
      <circle cx="7" cy="7" r="6" fill={temperatureColor(place)} stroke="var(--sv-foreground)" strokeOpacity={0.6} />
    </svg>
  );
}
