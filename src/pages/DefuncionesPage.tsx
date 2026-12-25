import { Suspense, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { SortableTable, type Column } from "@/components/map/SortableTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import { EXCLUDED_YEARS, parseWeek } from "@/constants/deaths";
import { track } from "@/lib/analytics";
import type { WeeklyDeaths } from "@/lib/api/defunciones";
import {
  PLACES,
  POSITION_LABEL,
  SPAIN,
  againstMean,
  deathWeeks,
  deathsDescription,
  deathsTitle,
  farAbove,
  formatDeaths,
  hasWeek53,
  headlineWeek,
  outOfRange,
  placeBySlug,
  referenceText,
  shortWeekText,
  weekRangeText,
  yearSoFar,
  type DeathWeek,
  type FullWeek,
  type Place,
} from "@/lib/defunciones";
import { formatDate } from "@/lib/format";
import { lazyChart } from "@/lib/lazyChart";
import { useWeeklyDeaths } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const DeathsChart = lazyChart(() => import("@/components/defunciones/DeathsChart"));

const NO_DATA = "sin dato";

export default function DefuncionesPage() {
  const { data, isError, error, refetch } = useWeeklyDeaths();
  useDocumentMeta(deathsTitle, deathsDescription(data));
  if (data) return <Content data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando las defunciones de cada semana…" />;
}

/** `?comunidad=galicia` opens the page with that community. */
function Content({ data }: { data: WeeklyDeaths }) {
  const [params] = useSearchParams();
  // Only in the state: writing it in the address would count as another page view.
  const [slug, setSlug] = useState(params.get("comunidad"));
  const place = placeBySlug(slug);
  const weeks = useMemo(() => deathWeeks(data, place), [data, place]);
  const headline = headlineWeek(weeks);

  return (
    <div>
      <PageHeader
        title="Defunciones por semana"
        description="Cuántas personas mueren cada semana en España y en cada comunidad, y si son más o menos que en las mismas fechas de otros años, con los datos del Instituto Nacional de Estadística (INE)."
      />

      <label className="sv-label mb-6 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
        Ver los datos de
        <select
          value={place.slug}
          onChange={(e) => {
            setSlug(e.target.value);
            track("deaths_community_changed", { community: e.target.value || "none" });
          }}
          className="sv-select w-full sm:w-auto"
        >
          <option value={SPAIN.slug}>Toda España</option>
          {PLACES.map((p) => (
            <option key={p.code} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      {headline && <Summary data={data} place={place} weeks={weeks} week={headline} />}
      <Evolution data={data} place={place} weeks={weeks} />
      <WeekByWeek place={place} weeks={weeks} />
      <HowToRead data={data} />
      <DeathsSource data={data} />
    </div>
  );
}

function Summary({ data, place, weeks, week }: { data: WeeklyDeaths; place: Place; weeks: DeathWeek[]; week: FullWeek }) {
  const { deaths, usual, position } = week;
  const years = referenceText(week.code);
  const year = yearSoFar(data, place, week.code);
  const { total, above, below } = outOfRange(weeks);
  const unsettled = weeks.filter((w) => !w.settled);

  const figures: [value: string, label: string][] = [
    [formatDeaths(deaths), `defunciones ${place.inside}, en la semana ${weekRangeText(week)}`],
    [formatDeaths(usual.mean), "de media en las mismas fechas de otros cinco años"],
  ];

  return (
    <div aria-live="polite">
      <dl className="grid gap-x-8 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-2">
        {figures.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mb-1 whitespace-nowrap text-5xl font-medium leading-none tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 max-w-2xl text-[17px] leading-relaxed">
        En la semana {weekRangeText(week)} murieron {place.inside}{" "}
        <strong className="font-semibold">{formatDeaths(deaths)} personas</strong>, {againstMean(deaths, usual)}. En las
        mismas fechas de {years} fueron entre {formatDeaths(usual.min)} y {formatDeaths(usual.max)}:{" "}
        {position === "within" && "esta semana está dentro de lo que pasó esos años."}
        {position === "above" && "esta semana hubo más que en cualquiera de esos años."}
        {position === "below" && "esta semana hubo menos que en cualquiera de esos años."}
      </p>
      {year && (
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
          En las {year.weeks} primeras semanas de {year.year} han sido {formatDeaths(year.deaths)},{" "}
          {againstMean(year.deaths, year.usual)} de esos años ({formatDeaths(year.usual.mean)}).
        </p>
      )}
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
        Estos datos <strong className="font-semibold">no dicen de qué murió nadie</strong>. Que una semana quede por encima
        o por debajo de otros años no indica la causa, y pasa a menudo: en las últimas {total} semanas comparadas, {weeksText(above)}{" "}
        por encima y {weeksText(below)} por debajo.
      </p>
      {unsettled.length > 0 && (
        <p className="mt-4 max-w-2xl text-muted">
          El INE ya ha publicado hasta el {formatDate(unsettled.at(-1)!.end)}, pero en las {unsettled.length === 2 ? "dos" : unsettled.length} últimas
          semanas suelen faltar muertes por anotar. Por eso no las usamos aquí y van aparte en el gráfico y en la tabla.
        </p>
      )}
    </div>
  );
}

function Evolution({ data, place, weeks }: { data: WeeklyDeaths; place: Place; weeks: DeathWeek[] }) {
  return (
    <section className="mt-12 scroll-mt-6" id="evolucion" aria-labelledby="evolucion-titulo">
      <h2 id="evolucion-titulo" className="text-2xl text-foreground">
        El último año, {place.inside}
      </h2>
      <p className="mb-4 mt-1 max-w-2xl text-muted">
        Defunciones de cada semana. La franja va del año con menos al año con más de los cinco con que se compara, y la
        línea discontinua es su media. Las semanas con un círculo aún están incompletas.
      </p>
      <Suspense fallback={<div className="h-96" />}>
        <DeathsChart
          weeks={weeks}
          label={`Defunciones de cada semana ${place.inside} en el último año, frente a las mismas fechas de otros cinco años. Las cifras están en la tabla de debajo.`}
        />
      </Suspense>
      {farAbove(weeks).map((w) => (
        <p key={w.code} className="mt-3 max-w-2xl">
          En la semana {weekRangeText(w)}, el INE da {formatDeaths(w.deaths)} defunciones {place.inside}, muchas más que en
          las demás. {data.provisionalFrom && w.code >= data.provisionalFrom && "Es una cifra provisional. "}Los datos no
          dicen el motivo.
        </p>
      ))}
      <p className="mt-2 text-xs text-muted">
        Fuente: elaboración propia con datos del INE (EDeS) publicados el {formatDate(data.updated)}.
        {data.provisionalFrom && <> Las cifras desde {parseWeek(data.provisionalFrom).year} son provisionales.</>}
      </p>
    </section>
  );
}

/** «8 quedaron», «una quedó», «ninguna quedó». */
const weeksText = (count: number) => (count > 1 ? `${count} quedaron` : count === 1 ? "una quedó" : "ninguna quedó");

const positionText = (w: DeathWeek) => (!w.settled ? "Aún incompleta" : w.position ? POSITION_LABEL[w.position] : NO_DATA);

const COLUMNS: Column<DeathWeek>[] = [
  { key: "week", label: "Semana", value: (w) => w.code, render: (w) => <span className="whitespace-nowrap">{shortWeekText(w)}</span> },
  { key: "deaths", label: "Defunciones", numeric: true, value: (w) => w.deaths, render: (w) => (w.deaths == null ? NO_DATA : formatDeaths(w.deaths)) },
  { key: "mean", label: "Media de otros años", numeric: true, value: (w) => w.usual?.mean ?? null, render: (w) => (w.usual ? formatDeaths(w.usual.mean) : NO_DATA) },
  {
    key: "range",
    label: "Del año con menos al año con más",
    numeric: true,
    value: (w) => w.usual?.max ?? null,
    render: (w) => (w.usual ? `${formatDeaths(w.usual.min)} – ${formatDeaths(w.usual.max)}` : NO_DATA),
  },
  { key: "position", label: "Frente a esos años", value: positionText },
];

function WeekByWeek({ place, weeks }: { place: Place; weeks: DeathWeek[] }) {
  return (
    <section className="mt-12" id="semanas" aria-labelledby="semanas-titulo">
      <h2 id="semanas-titulo" className="mb-2 text-2xl text-foreground">
        Semana a semana
      </h2>
      <div className="flex max-h-[38rem] flex-col overflow-hidden border-b border-foreground">
        <SortableTable
          caption={
            <span className="block text-sm leading-relaxed text-muted">
              Defunciones de cada semana, de lunes a domingo, {place.inside}, y las de las mismas fechas de los cinco años
              con que se compara.
            </span>
          }
          columns={COLUMNS}
          rows={weeks}
          rowKey={(w) => w.code}
          initialSort={{ column: "week", direction: "descending" }}
        />
      </div>
    </section>
  );
}

function HowToRead({ data }: { data: WeeklyDeaths }) {
  const last = data.weeks.at(-1)!;
  const { year } = parseWeek(last);
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="como">
      <h2 id="como" className="text-2xl text-foreground">
        Cómo leer estos datos
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          <Strong>Con qué se compara.</Strong> Cada semana, con la misma de los cinco años anteriores, sin contar{" "}
          {EXCLUDED_YEARS.join(" ni ")}: la pandemia disparó las muertes de esos dos años, y cualquier otra semana parecería baja a su lado.
          Las de {year} se comparan con {referenceText(last)}. La media y la franja son cuentas nuestras, no del INE.
        </li>
        <li>
          <Strong>Salirse de la franja es normal.</Strong> Son solo cinco años. Aunque nada cambiara, más o menos una de
          cada tres semanas quedaría por encima o por debajo de todos ellos.
        </li>
        <li>
          <Strong>No dice la causa.</Strong> El INE cuenta aquí las muertes por cualquier motivo. No son las muertes que se
          esperaban ni las debidas al calor, al frío o a una enfermedad, y con estos datos no se pueden saber.
        </li>
        <li>
          <Strong>La población cambia.</Strong> Cada año viven más personas en España, y de más edad, así que lo normal es
          que las muertes suban poco a poco. No lo corregimos. Por eso comparamos con años cercanos: hacerlo con los de hace
          décadas engaña.
        </li>
        <li>
          <Strong>Lo último es provisional.</Strong> El INE hace estas cifras con las muertes que se van anotando en los
          registros civiles
          {data.provisionalFrom && <>, y las que hay desde {parseWeek(data.provisionalFrom).year} aún pueden cambiar</>}. Lo
          que más cambia es lo más reciente: entre lo publicado en noviembre y en diciembre de 2026, la última semana subió
          un 2,8 % en España; la anterior, un 1,1 %, y las demás, menos de un 0,3 %.
        </li>
        <li>
          <Strong>Dónde se cuenta cada muerte.</Strong> En la comunidad donde vivía la persona o, si no consta, en la del
          registro civil donde se anotó. El total de España incluye a quienes murieron aquí y vivían en otro país, así que
          las comunidades suman un poco menos.
        </li>
        <li>
          <Strong>Donde vive menos gente, la cifra salta más.</Strong> En Ceuta, Melilla o La Rioja, unas pocas muertes
          cambian mucho la semana. Si alguna se aleja mucho de las demás, la mostramos tal como la da el INE, que no explica
          el motivo.
        </li>
        <li>
          <Strong>La semana 53.</Strong> Solo la tienen algunos años{hasWeek53(year) && <>, como {year}</>}, y cae en Nochevieja.
          En los que no la tienen, se compara con la primera semana del año siguiente, que son las mismas fechas.
        </li>
      </ul>
      <p className="mt-4 text-[15px] text-muted">
        Más series de población, empleo y economía, en{" "}
        <Link to="/indicadores#demografia" className="sv-link">
          Indicadores
        </Link>
        . Los muertos en accidentes de carretera, en{" "}
        <Link to="/trafico" className="sv-link">
          Tráfico
        </Link>
        .
      </p>
    </section>
  );
}

const Strong = ({ children }: { children: string }) => (
  <strong className="font-semibold text-foreground">{children}</strong>
);

function DeathsSource({ data }: { data: WeeklyDeaths }) {
  const { source, updated, weeks } = data;
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Elaboración propia con datos extraídos del sitio web del INE:{" "}
        <a href="https://www.ine.es/" target="_blank" rel="noreferrer" className="sv-link">
          www.ine.es
        </a>
        .{" "}
        <a href={source.url} target="_blank" rel="noreferrer" className="sv-link">
          {source.title}
        </a>
        , actualizada el {formatDate(updated)}. El INE la publica una vez al mes y permite reutilizarla con sus{" "}
        <a href={source.terms} target="_blank" rel="noreferrer" className="sv-link">
          condiciones
        </a>
        . El INE no participa en esta página ni la respalda.
      </p>
      <p>
        Nuestros datos: España y cada comunidad, semana a semana desde {parseWeek(weeks[0]).year}{" "}
        <a href="/data/defunciones.json" download className="sv-link">
          (JSON)
        </a>
        .
      </p>
    </div>
  );
}
