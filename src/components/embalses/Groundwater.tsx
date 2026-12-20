import { Suspense } from "react";
import { lazyChart } from "@/lib/lazyChart";
import type { Groundwater as GroundwaterData } from "@/lib/api/subterraneas";
import { formatDate } from "@/lib/format";
import {
  LEVELS,
  NO_DATA_COLOR,
  basinText,
  formatMonth,
  groundwaterByBasin,
  groundwaterSummary,
  trendSummary,
  type BasinGroundwater,
} from "@/lib/groundwater";
import { ISLAND_ZONES } from "@/lib/islands";
import { useGroundwater } from "@/lib/queries";

const GroundwaterChart = lazyChart(() => import("@/components/embalses/GroundwaterChart"));

const LINK = "underline underline-offset-2 hover:text-accent";
const BULLETIN = "https://www.miteco.gob.es/es/agua/temas/evaluacion-de-los-recursos-hidricos/boletin-hidrologico.html";
const NETWORK =
  "https://www.miteco.gob.es/es/agua/temas/evaluacion-de-los-recursos-hidricos/red-oficial-seguimiento/red-seguimiento-piezometrico.html";
const BALEARES = ISLAND_ZONES.find((z) => z.group === "baleares");

/** The aquifers, from the monthly piezometers of the bulletin. Quietly absent if the file fails. */
export function Groundwater() {
  const { data } = useGroundwater();
  return data ? <GroundwaterSection data={data} /> : null;
}

function GroundwaterSection({ data }: { data: GroundwaterData }) {
  const { month, updated, stations, history } = data;
  const basins = groundwaterByBasin(stations);
  const trend = trendSummary(stations);

  return (
    <section id="aguas-subterraneas" className="mt-10">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-2">
        <h2 className="text-2xl text-foreground">Aguas subterráneas</h2>
        <p className="border border-foreground px-2 py-0.5 text-sm font-semibold text-foreground">
          Dato de {formatMonth(month)}
          {updated && <span className="font-normal text-muted"> · publicado el {formatDate(updated)}</span>}
        </p>
      </div>
      <p className="mt-1 max-w-2xl text-muted">
        Bajo tierra también se guarda agua, en los acuíferos. El Ministerio mira su nivel cada mes en 50 piezómetros de
        referencia: pozos estrechos hechos solo para medirlo. {groundwaterSummary(data)} {trend}
      </p>

      <Legend />
      <ul className="mt-3 border-t border-foreground">
        {basins.map((basin) => (
          <BasinRow key={basin.basinCode} basin={basin} month={month} />
        ))}
      </ul>
      <p className="mt-3 max-w-2xl text-sm text-muted">
        Por debajo de lo normal quiere decir que el agua estaba más baja que en el 70&nbsp;% de las medidas de ese
        piezómetro desde que tiene datos; por encima, más alta que en el 70&nbsp;%. Hay pocos por cuenca: dan una idea de
        cómo van, no el estado de cada acuífero.
      </p>

      <h3 className="mt-8 text-xl text-foreground">Los últimos cinco años</h3>
      <p className="mb-3 mt-1 max-w-2xl text-muted">
        Qué parte de los piezómetros con dato estaba en cada nivel, mes a mes. Los meses anteriores los calculamos
        nosotros con la regla del Ministerio y las medidas que había entonces.
      </p>
      <Suspense fallback={<div className="h-60" />}>
        <GroundwaterChart
          history={history}
          ariaLabel="Piezómetros por debajo, en y por encima de lo normal cada mes de los últimos cinco años"
        />
      </Suspense>

      <p className="mt-6 max-w-2xl border-l-2 border-water-line pl-3 text-foreground">
        En Baleares y en las islas sin grandes embalses, los acuíferos son lo que más importa: de ellos sale buena parte
        del agua. Pero estos piezómetros solo están en las cuencas de la península que gestiona el Estado.
        {BALEARES && (
          <>
            {" "}
            En Baleares, el{" "}
            <a href={BALEARES.publisher.url} target="_blank" rel="noreferrer" className={LINK}>
              {BALEARES.publisher.name}
            </a>{" "}
            publica cada mes sus reservas.
          </>
        )}{" "}
        Las demás islas están más abajo, con quién publica las suyas.
      </p>

      <p className="mt-4 max-w-2xl text-xs leading-relaxed text-muted">
        Origen de los datos:{" "}
        <a href={BULLETIN} target="_blank" rel="noreferrer" className={LINK}>
          Ministerio para la Transición Ecológica y el Reto Demográfico
        </a>
        , boletín hidrológico, con la{" "}
        <a href={NETWORK} target="_blank" rel="noreferrer" className={LINK}>
          red oficial de piezómetros
        </a>
        . Medidas de {formatMonth(month)}
        {updated && `, actualizadas el ${formatDate(updated)}`}. Nuestros datos en JSON:{" "}
        <a href="/data/subterraneas.json" download className={LINK}>
          piezómetros
        </a>
        .
      </p>
    </section>
  );
}

function Legend() {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
      {LEVELS.map((level) => (
        <li key={level.key} className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 border border-foreground/30" style={{ background: level.color }} aria-hidden="true" />
          {level.label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 border border-dashed border-muted" style={{ background: NO_DATA_COLOR }} aria-hidden="true" />
        Sin dato
      </li>
    </ul>
  );
}

function BasinRow({ basin, month }: { basin: BasinGroundwater; month: string }) {
  const segments = [
    ...LEVELS.map((level) => ({ key: level.key, count: basin[level.key], color: level.color })),
    { key: "none", count: basin.none, color: NO_DATA_COLOR },
  ].filter((s) => s.count > 0);

  return (
    <li className="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1 border-b border-border py-2 sm:grid-cols-[13rem_1fr_12rem]">
      <span className="font-heading text-lg font-medium italic leading-tight text-water-line">{basin.basin}</span>
      <span className="text-right text-sm tabular-nums text-muted sm:order-last">{basinText(basin, month)}</span>
      <span className="col-span-2 flex h-3 w-full gap-px sm:col-span-1" aria-hidden="true">
        {segments.map((s) => (
          <span
            key={s.key}
            className={s.key === "none" ? "border border-dashed border-muted" : undefined}
            style={{ flexGrow: s.count, flexBasis: 0, background: s.color }}
          />
        ))}
      </span>
    </li>
  );
}
