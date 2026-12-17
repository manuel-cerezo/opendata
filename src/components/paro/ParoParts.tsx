import { Suspense } from "react";
import { Link } from "react-router-dom";
import { Spinner } from "@/components/ui/States";
import type { RegisteredUnemployment, UnemploymentMap } from "@/lib/api/paro";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import { lazyChart } from "@/lib/lazyChart";
import { paroProvincePath, type UnemploymentProvince } from "@/lib/paro";
import {
  compareRate,
  formatChange,
  formatPeople,
  formatRate,
  monthAndYear,
  monthName,
  type RegisteredFigures,
} from "@/lib/unemployment";

const ParoChart = lazyChart(() => import("@/components/charts/ParoChart"));

const LINK = "underline underline-offset-2 hover:text-accent";

/** Registered unemployment and the rate of the EPA, in big figures. */
export function ParoFigures({ figures, rate, rates }: { figures: RegisteredFigures; rate: number | null; rates?: UnemploymentMap }) {
  return (
    <dl className="grid gap-x-10 gap-y-6 border-t border-fg pt-4 sm:grid-cols-2">
      <div>
        <dt className="text-xl text-fg">Paro registrado, {monthAndYear(figures.month)}</dt>
        <dd className="mt-1">
          <span className="font-heading text-5xl font-medium leading-none tabular-nums text-fg">{formatPeople(figures.count)}</span>{" "}
          <span className="text-lg text-muted">personas</span>
          <p className="mt-2 text-[15px] leading-snug text-muted">
            {formatChange(figures.monthPercent)} frente a {monthName(figures.previousMonth)} y {formatChange(figures.yearPercent)}{" "}
            frente a hace un año.
          </p>
        </dd>
      </div>
      {rate !== null && rates && (
        <div>
          <dt className="text-xl text-fg">Tasa de paro (EPA), {formatEuroPeriod(rates.period)}</dt>
          <dd className="mt-1">
            <span className="font-heading text-5xl font-medium leading-none tabular-nums text-fg">{formatRate(rate)}</span>{" "}
            <span className="text-lg text-muted">%</span>
            <p className="mt-2 text-[15px] leading-snug text-muted">
              {rate === rates.spain ? "La EPA sale cada tres meses; el paro registrado, cada mes." : compareRate(rate - rates.spain)}
            </p>
          </dd>
        </div>
      )}
    </dl>
  );
}

/** How registered unemployment has changed, month by month (the chart only loads in the browser). */
export function ParoEvolution({ data, code, place }: { data: RegisteredUnemployment; code?: string; place: string }) {
  return (
    <section className="mt-12">
      <h2 className="text-2xl text-fg">Cómo ha cambiado</h2>
      <p className="mt-1 mb-4 max-w-2xl text-[15px] text-muted">
        Personas apuntadas al paro en {place} el último día de cada mes, desde {monthAndYear(data.months[0])}. El paro
        sube y baja con las estaciones: compara cada mes con el mismo mes del año anterior.
      </p>
      <Suspense fallback={<Spinner />}>
        <ParoChart data={data} code={code} label={`Paro registrado en ${place}, cada mes`} />
      </Suspense>
    </section>
  );
}

/** Every province, each to its page, with its change in a year. */
export function ParoProvinceList({ provinces, current }: { provinces: UnemploymentProvince[]; current?: string }) {
  return (
    <ul className="grid grid-cols-1 gap-x-5 border-t border-fg min-[420px]:grid-cols-2 sm:grid-cols-3 sm:gap-x-8 lg:grid-cols-4">
      {provinces.map((p) => (
        <li key={p.code}>
          <Link
            to={paroProvincePath(p.name)}
            aria-current={p.code === current ? "page" : undefined}
            className="flex items-baseline justify-between gap-2 border-b border-border py-2 hover:bg-land aria-[current=page]:bg-land"
          >
            <span className="font-heading text-lg font-medium italic leading-tight text-fg">{p.name}</span>
            <span className="whitespace-nowrap text-sm tabular-nums text-muted">{formatChange(p.figures.yearPercent)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** What each figure counts, shared by the page of Spain and those of the provinces. */
export function HowItsCounted() {
  return (
    <aside className="mt-12 max-w-2xl border-l-2 border-muted pl-4 text-muted" aria-label="Qué cuenta cada cifra">
      <h2 className="text-xl text-fg">Paro registrado y tasa de paro</h2>
      <p className="mt-1">
        El paro registrado cuenta cada mes a quien está apuntado sin trabajo en las oficinas de empleo, según el SEPE. No
        cuenta a quien busca trabajo sin apuntarse, ni a algunos apuntados, como quien ya trabaja y busca otro empleo o
        quien estudia.
      </p>
      <p className="mt-2">
        La tasa de paro sale de la Encuesta de Población Activa (EPA) del INE: cada trimestre pregunta en miles de hogares
        quién busca trabajo, esté apuntado o no, y da el porcentaje de la población activa. Por eso las dos cifras no
        coinciden, y la de la EPA sale menos a menudo.
      </p>
      <p className="mt-2">
        Las cifras de cada provincia suman las de sus municipios. El SEPE oculta las de los pueblos con menos de cinco
        parados, que cuentan aquí como dos: por eso las cifras van redondeadas.
      </p>
    </aside>
  );
}

/** Who publishes the data, of when, and our file. */
export function ParoSource({ data, rates }: { data: RegisteredUnemployment; rates?: UnemploymentMap }) {
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Origen de los datos:{" "}
        <a href={data.source.url} target="_blank" rel="noreferrer" className={LINK}>
          {data.source.name}
        </a>{" "}
        del {data.source.author}, de {monthAndYear(data.months.at(-1)!)}
        {rates && <>, y Encuesta de Población Activa del INE, {formatEuroPeriod(rates.period)}</>}. Las sumas por provincia
        son nuestras.
      </p>
      <p>
        Nuestros datos: paro registrado de cada mes y provincia{" "}
        <a href="/data/paro-registrado.json" download className={LINK}>
          (JSON)
        </a>{" "}
        y tasa de paro de cada provincia{" "}
        <a href="/data/paro-provincias.json" download className={LINK}>
          (JSON)
        </a>
        .
      </p>
    </div>
  );
}
