import { Suspense } from "react";
import { Link } from "react-router-dom";
import { Spinner } from "@/components/ui/States";
import type { Affiliates, RegisteredUnemployment, UnemploymentMap } from "@/lib/api/paro";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import { formatDate } from "@/lib/format";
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

const millionsFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** «2,42» and «millones de personas», or «98.200» and «personas»: the figure, big, and its unit. */
function bigFigure(count: number, unit: string): [string, string] {
  return count >= 1_000_000 ? [millionsFmt.format(count / 1_000_000), `millones de ${unit}`] : [formatPeople(count), unit];
}

/** A figure of every month, big, with its changes in a month and in a year. */
function MonthlyFigure({ title, figures, unit }: { title: string; figures: RegisteredFigures; unit: string }) {
  const [number, label] = bigFigure(figures.count, unit);
  return (
    <div>
      <dt className="text-xl text-foreground">
        {title}, {monthAndYear(figures.month)}
      </dt>
      <dd className="mt-1">
        <span className="font-heading text-5xl font-medium leading-none tabular-nums text-foreground">{number}</span>{" "}
        <span className="text-lg text-muted">{label}</span>
        <p className="mt-2 text-[15px] leading-snug text-muted">
          {formatChange(figures.monthPercent)} frente a {monthName(figures.previousMonth)} y {formatChange(figures.yearPercent)}{" "}
          frente a hace un año.
        </p>
      </dd>
    </div>
  );
}

interface FiguresProps {
  figures: RegisteredFigures;
  rate: number | null;
  rates?: UnemploymentMap;
  /** Affiliates to the Social Security (OD-55). */
  affiliates?: RegisteredFigures | null;
}

/** Registered unemployment, the rate of the EPA and the affiliates to the Social Security, in big figures. */
export function ParoFigures({ figures, rate, rates, affiliates }: FiguresProps) {
  return (
    <dl className="grid gap-x-10 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-2 lg:grid-cols-3">
      <MonthlyFigure title="Paro registrado" figures={figures} unit="personas" />
      {rate !== null && rates && (
        <div>
          <dt className="text-xl text-foreground">Tasa de paro (EPA), {formatEuroPeriod(rates.period)}</dt>
          <dd className="mt-1">
            <span className="font-heading text-5xl font-medium leading-none tabular-nums text-foreground">{formatRate(rate)}</span>{" "}
            <span className="text-lg text-muted">%</span>
            <p className="mt-2 text-[15px] leading-snug text-muted">
              {rate === rates.spain ? "La EPA sale cada tres meses; el paro registrado, cada mes." : compareRate(rate - rates.spain)}
            </p>
          </dd>
        </div>
      )}
      {affiliates && <MonthlyFigure title="Afiliados a la Seguridad Social" figures={affiliates} unit="afiliados" />}
    </dl>
  );
}

/** How registered unemployment has changed, month by month (the chart only loads in the browser). */
export function ParoEvolution({ data, code, place }: { data: RegisteredUnemployment; code?: string; place: string }) {
  return (
    <section className="mt-12">
      <h2 className="text-2xl text-foreground">Cómo ha cambiado</h2>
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

/** How the affiliates to the Social Security have changed, month by month (OD-55). */
export function AffiliatesEvolution({ data, code, place }: { data: Affiliates; code?: string; place: string }) {
  return (
    <section className="mt-12">
      <h2 className="text-2xl text-foreground">Afiliados a la Seguridad Social</h2>
      <p className="mt-1 mb-4 max-w-2xl text-[15px] text-muted">
        Media de los afiliados de cada día del mes en {place}, desde {monthAndYear(data.months[0])}. Es la cifra que mejor
        sigue el empleo cada mes: sube en verano y baja al acabar el curso o la temporada.
      </p>
      <Suspense fallback={<Spinner />}>
        <ParoChart
          data={data}
          code={code}
          name="Afiliados"
          color="blue"
          label={`Afiliados a la Seguridad Social en ${place}, cada mes`}
        />
      </Suspense>
    </section>
  );
}

/** Every province, each to its page, with its change in a year. */
export function ParoProvinceList({ provinces, current }: { provinces: UnemploymentProvince[]; current?: string }) {
  return (
    <ul className="grid grid-cols-1 gap-x-5 border-t border-foreground min-[420px]:grid-cols-2 sm:grid-cols-3 sm:gap-x-8 lg:grid-cols-4">
      {provinces.map((p) => (
        <li key={p.code}>
          <Link
            to={paroProvincePath(p.name)}
            aria-current={p.code === current ? "page" : undefined}
            className="flex items-baseline justify-between gap-2 border-b border-border py-2 hover:bg-land aria-[current=page]:bg-land"
          >
            <span className="font-heading text-lg font-medium italic leading-tight text-foreground">{p.name}</span>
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
      <h2 className="text-xl text-foreground">Paro registrado, tasa de paro y afiliados</h2>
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
        Los afiliados a la Seguridad Social son la otra cara: cuentan a quien trabaja y cotiza, como asalariado o como
        autónomo. Es la media de los días del mes, y cuenta altas, no personas: quien tiene dos empleos cuenta dos veces.
        Cada alta va a la provincia donde se cotiza, que no siempre es donde se vive.
      </p>
      <p className="mt-2">
        Las cifras de paro de cada provincia suman las de sus municipios. El SEPE oculta las de los pueblos con menos de cinco
        parados, que cuentan aquí como dos: por eso las cifras van redondeadas.
      </p>
    </aside>
  );
}

/** Who publishes the data, of when, and our files. */
export function ParoSource({ data, rates, affiliates }: { data: RegisteredUnemployment; rates?: UnemploymentMap; affiliates?: Affiliates }) {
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
      {affiliates && (
        <p>
          Afiliados:{" "}
          <a href={affiliates.source.url} target="_blank" rel="noreferrer" className={LINK}>
            {affiliates.source.name}
          </a>{" "}
          de la Seguridad Social ({affiliates.source.author}), de {monthAndYear(affiliates.months.at(-1)!)}, actualizada
          el {formatDate(affiliates.updated)}.
        </p>
      )}
      <p>
        Nuestros datos: paro registrado de cada mes y provincia{" "}
        <a href="/data/paro-registrado.json" download className={LINK}>
          (JSON)
        </a>
        , tasa de paro de cada provincia{" "}
        <a href="/data/paro-provincias.json" download className={LINK}>
          (JSON)
        </a>{" "}
        y afiliados de cada mes y provincia{" "}
        <a href="/data/afiliados.json" download className={LINK}>
          (JSON)
        </a>
        .
      </p>
    </div>
  );
}
