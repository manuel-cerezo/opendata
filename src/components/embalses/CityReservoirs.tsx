import { cityPercent, cityReservoirs, formatSmallVolume, readingTime } from "@/lib/ceutaMelilla";
import type { IslandZone } from "@/lib/islands";
import { useCityReservoirs } from "@/lib/queries";

const LINK = "underline underline-offset-2 hover:text-accent";

/** What the filling of its reservoirs doesn't say, after «Están al 47 %». */
const SUPPLY: Record<string, string> = {
  Ceuta: "La mayor parte del agua de Ceuta sale de la desaladora, así que este porcentaje no mide por sí solo si hay agua para la ciudad.",
  Melilla: "Melilla bebe sobre todo agua desalada y de pozos, así que este porcentaje no mide por sí solo si hay agua para la ciudad.",
};

/** The reservoirs of Ceuta or Melilla, read once a day; also in the prerendered HTML. */
export function CityReservoirs({ zone }: { zone: IslandZone }) {
  const { data } = useCityReservoirs(zone.group === "ciudad");
  const reservoirs = cityReservoirs(data, zone);
  const percent = cityPercent(reservoirs);
  if (!data || percent === null) return null;
  const water = reservoirs.reduce((sum, r) => sum + r.volume, 0);
  const capacity = reservoirs.reduce((sum, r) => sum + r.capacity, 0);
  const one = reservoirs.length === 1;

  return (
    <section className="mt-10 max-w-2xl">
      <h2 className="text-2xl text-foreground">{one ? "Su embalse" : "Sus embalses"}, día a día</h2>
      <p className="mt-1 text-[17px] leading-relaxed">
        {one ? `${reservoirs[0].name} guarda` : `Guardan`} {formatSmallVolume(water)} de los {formatSmallVolume(capacity)} hm³ que
        caben: {one ? "está" : "están"} al <strong className="font-semibold tabular-nums">{Math.round(percent)} %</strong>.{" "}
        {SUPPLY[zone.name]}
      </p>
      <dl className="mt-5 grid grid-cols-[max-content_minmax(0,1fr)_3.5rem] items-center gap-x-3 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_3.5rem]">
        {reservoirs.map((r) => (
          <div className="contents" key={r.code}>
            <dt className="text-sm text-foreground">
              {r.name}
              <span className="block whitespace-nowrap text-xs tabular-nums text-muted">
                {formatSmallVolume(r.volume)} de {formatSmallVolume(r.capacity)} hm³
              </span>
            </dt>
            <dd aria-hidden="true" className="h-3 bg-border/40">
              <span className="block h-full bg-water" style={{ width: `${Math.min(100, r.percent)}%` }} />
            </dd>
            <dd className="text-right font-semibold tabular-nums">{Math.round(r.percent)} %</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-sm text-muted">
        {one ? "Es un embalse pequeño" : "Son embalses pequeños"}, de menos de 2 hm³{one ? "" : " cada uno"}. Sus cifras no
        cuentan en el total de España, que sale del boletín semanal del Ministerio.
      </p>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Fuente:{" "}
        <a href={data.url} target="_blank" rel="noreferrer" className={LINK}>
          SAIH Guadalquivir (Confederación Hidrográfica del Guadalquivir)
        </a>
        . Datos no contrastados, leídos el {readingTime(data.updated)}. Los leemos una vez al día.{" "}
        <a href="/data/ceuta-melilla.json" download className={LINK}>
          Datos en JSON
        </a>
        .
      </p>
    </section>
  );
}
