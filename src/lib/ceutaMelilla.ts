import type { CityReservoir, CityReservoirs } from "./api/ceutaMelilla";
import type { IslandZone } from "./islands";

/** The reservoirs of Ceuta or Melilla in a reading, or none for any other place. */
export const cityReservoirs = (data: CityReservoirs | undefined, zone: IslandZone): CityReservoir[] =>
  zone.group === "ciudad" ? (data?.reservoirs.filter((r) => r.city === zone.name) ?? []) : [];

/** Water over capacity of all of them, in %: they are read at the same time by the same source. */
export function cityPercent(reservoirs: CityReservoir[]): number | null {
  const capacity = reservoirs.reduce((sum, r) => sum + r.capacity, 0);
  if (!capacity) return null;
  return (reservoirs.reduce((sum, r) => sum + r.volume, 0) / capacity) * 100;
}

/** «17 de diciembre de 2026 a las 8:20», in the time of mainland Spain, as the SAIH gives it. */
export function readingTime(updated: string): string {
  const date = new Date(updated);
  const day = date.toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
  const time = date.toLocaleTimeString("es-ES", { hour: "numeric", minute: "2-digit", timeZone: "Europe/Madrid" });
  return `${day} a las ${time}`;
}

const hm3 = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Small reservoirs: hundredths of a hm³, ten million litres. */
export const formatSmallVolume = (value: number) => hm3.format(value);

/** «Los embalses de Ceuta estaban al 47 % el 17 de diciembre de 2026.» */
export function citySummary(data: CityReservoirs | undefined, zone: IslandZone): string | null {
  const reservoirs = cityReservoirs(data, zone);
  const percent = cityPercent(reservoirs);
  if (!data || percent === null) return null;
  const day = new Date(data.updated).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
  const subject = reservoirs.length === 1 ? `El embalse de ${zone.name}, ${reservoirs[0].name},` : `Los embalses de ${zone.name}`;
  return `${subject} ${reservoirs.length === 1 ? "estaba" : "estaban"} al ${Math.round(percent)} % el ${day}.`;
}
