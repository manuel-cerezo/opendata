import { Suspense, useMemo } from "react";
import { Link } from "react-router-dom";
import { FooterCell, SortableTable, type Column } from "@/components/map/SortableTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import { YEAR_WEEKS, weekDates } from "@/constants/wildfires";
import type { BurnedArea } from "@/lib/api/incendios";
import { shortWeekText } from "@/lib/defunciones";
import {
  againstMean,
  burnedFigures,
  burnedWeekText,
  burnedWeeks,
  dayText,
  firesDescription,
  firesTitle,
  formatHa,
  pastYears,
  roundHa,
  squareSide,
  worstWeeks,
  type BurnedFigures,
  type BurnedWeek,
} from "@/lib/incendios";
import { lazyChart } from "@/lib/lazyChart";
import { useBurnedArea } from "@/lib/queries";
import { listText } from "@/lib/reservoirNames";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const BurnedChart = lazyChart(() => import("@/components/incendios/BurnedChart"));

/** Where the MITECO links its provisional figures: the report by community and the PDFs of the statistics. */
const OFFICIAL = "https://www.miteco.gob.es/es/biodiversidad/temas/incendios-forestales/estadisticas-avances.html";

export default function IncendiosPage() {
  const { data, isError, error, refetch } = useBurnedArea();
  useDocumentMeta(firesTitle, firesDescription(data));
  if (data) return <Content data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando la superficie quemada…" />;
}

function Content({ data }: { data: BurnedArea }) {
  const figures = useMemo(() => burnedFigures(data), [data]);
  return (
    <div>
      <PageHeader
        title="Superficie quemada por incendios"
        description="Cuántas hectáreas han ardido en España en lo que va de año, si son muchas o pocas frente a otros años y en qué semanas ardieron. Es una estimación por satélite, no la estadística oficial."
      />
      <Summary data={data} figures={figures} />
      <Evolution data={data} />
      <WeekByWeek data={data} figures={figures} />
      <Years data={data} figures={figures} />
      <HowToRead data={data} figures={figures} />
      <FiresSource data={data} />
    </div>
  );
}

function Summary({ data, figures }: { data: BurnedArea; figures: BurnedFigures }) {
  const { year, until } = data;
  const { total, mean, comparable, ahead, span } = figures;
  const lastYear = data.history[year - 1].total;
  const worst = worstWeeks(data);
  const cards: [value: string, label: string][] = [
    [roundHa(total), `hectáreas quemadas en ${year}, hasta el ${dayText(until)}`],
    [roundHa(mean), `hectáreas de media en las mismas fechas, de ${span}`],
  ];

  return (
    <>
      <dl className="grid gap-x-8 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-2">
        {cards.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mb-1 whitespace-nowrap text-5xl font-medium leading-none tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 max-w-2xl text-[17px] leading-relaxed">
        {total > 0 ? (
          <>
            Desde el 1 de enero hasta el {dayText(until)} de {year} han ardido en España unas{" "}
            <strong className="font-semibold">{roundHa(total)} hectáreas</strong>
            {comparable && <>, {againstMean(total, mean)} de esas fechas</>}.
          </>
        ) : (
          <>
            Desde el 1 de enero hasta el {dayText(until)} de {year}, los satélites no han visto en España ningún incendio de unas 30 hectáreas o más.
          </>
        )}
        {total >= 10_000 && <> Es la superficie de un cuadrado de {squareSide(total)} kilómetros de lado.</>}{" "}
        {comparable ? aheadText(data, ahead) : "Aún es pronto para comparar con otros años: en estas fechas suele haber ardido poco."} En todo{" "}
        {year - 1} fueron unas {roundHa(lastYear)}.
      </p>
      {worst && worst.weeks.length <= 3 && (
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
          {worst.weeks.length === 1 ? "Más de la mitad ardió en una sola semana: " : `Más de la mitad ardió en solo ${worst.weeks.length === 2 ? "dos" : "tres"} semanas: `}
          {listText(worst.weeks.map((w) => `la ${burnedWeekText(year, w.week)} (${roundHa(w.area)} hectáreas)`))}.
        </p>
      )}
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
        Lo calcula el sistema europeo EFFIS <strong className="font-semibold">con imágenes de satélite</strong>, que solo ven los incendios de unas
        30 hectáreas o más. No es la{" "}
        <a href={OFFICIAL} target="_blank" rel="noreferrer" className="sv-link">
          estadística oficial del Ministerio
        </a>
        , y sus cifras no coinciden.
      </p>
    </>
  );
}

/** Who had burned more by the same dates: «Solo 2025 y 2022 llevaban más a esas alturas del año.» */
function aheadText({ history }: BurnedArea, ahead: BurnedFigures["ahead"]): string {
  const count = Object.keys(history).length;
  if (!ahead.length) return `Ninguno de los ${count} años anteriores llevaba tanto en esas fechas.`;
  if (ahead.length <= 3) {
    return `De los ${count} años anteriores, solo ${listText(ahead.map((y) => String(y.year)))} ${ahead.length === 1 ? "llevaba" : "llevaban"} más en esas fechas.`;
  }
  return ahead.length === count
    ? `Los ${count} años anteriores llevaban más en esas fechas.`
    : `De los ${count} años anteriores, ${ahead.length} llevaban más en esas fechas.`;
}

function Evolution({ data }: { data: BurnedArea }) {
  const { year, until } = data;
  return (
    <section className="mt-12 scroll-mt-6" id="evolucion" aria-labelledby="evolucion-titulo">
      <h2 id="evolucion-titulo" className="text-2xl text-foreground">
        Cómo se ha ido sumando
      </h2>
      <p className="mb-4 mt-1 max-w-2xl text-muted">
        Hectáreas quemadas desde el 1 de enero. Donde la línea sube de golpe, ardió mucho en pocos días; donde va plana, casi nada.
      </p>
      <Suspense fallback={<div className="h-96" />}>
        <BurnedChart
          data={data}
          label={`Hectáreas quemadas en España desde el 1 de enero hasta el ${dayText(until)} de ${year}, frente a ${year - 1} y a la media desde 2006. Las cifras están en las tablas de debajo.`}
        />
      </Suspense>
      <p className="mt-2 text-xs text-muted">Fuente: EFFIS (Copernicus), con los datos hasta el {dayText(until)} de {year}. La media es una cuenta nuestra.</p>
    </section>
  );
}

function WeekByWeek({ data, figures }: { data: BurnedArea; figures: BurnedFigures }) {
  const { year } = data;
  const columns: Column<BurnedWeek>[] = [
    { key: "week", label: "Semana", value: (w) => w.week, render: (w) => <span className="whitespace-nowrap">{shortWeekText(weekDates(year, w.week))}</span> },
    { key: "area", label: `En ${year}`, numeric: true, value: (w) => w.area, render: (w) => formatHa(w.area) },
    { key: "mean", label: "Media de otros años", numeric: true, value: (w) => w.mean, render: (w) => formatHa(w.mean) },
    { key: "cumulative", label: "Desde enero", numeric: true, value: (w) => w.cumulative, render: (w) => formatHa(w.cumulative) },
  ];
  return (
    <section className="mt-12" id="semanas" aria-labelledby="semanas-titulo">
      <h2 id="semanas-titulo" className="mb-2 text-2xl text-foreground">
        Cuándo ha ardido
      </h2>
      <div className="flex max-h-[30rem] flex-col overflow-hidden border-b border-foreground">
        <SortableTable
          caption={
            <span className="block text-sm leading-relaxed text-muted">
              Hectáreas quemadas cada semana en España, y la media de la misma semana de {figures.span}. Un 0 es que el satélite no vio ningún
              incendio de ese tamaño, no que no hubiera ninguno.
            </span>
          }
          columns={columns}
          rows={burnedWeeks(data)}
          rowKey={(w) => w.week}
          initialSort={{ column: "area", direction: "descending" }}
        />
      </div>
    </section>
  );
}

interface YearRow {
  year: number;
  soFar: number;
  /** Null while the year isn't over. */
  total: number | null;
}

function Years({ data, figures }: { data: BurnedArea; figures: BurnedFigures }) {
  const { year, until } = data;
  const rows: YearRow[] = [...pastYears(data), { year, soFar: figures.total, total: null }];
  const columns: Column<YearRow>[] = [
    { key: "year", label: "Año", value: (y) => y.year },
    { key: "soFar", label: `Hasta el ${dayText(until)}`, numeric: true, value: (y) => y.soFar, render: (y) => formatHa(y.soFar) },
    { key: "total", label: "Todo el año", numeric: true, value: (y) => y.total, render: (y) => (y.total == null ? "Sin cerrar" : formatHa(y.total)) },
  ];
  return (
    <section className="mt-12" id="anos" aria-labelledby="anos-titulo">
      <h2 id="anos-titulo" className="mb-2 text-2xl text-foreground">
        Año a año
      </h2>
      <div className="flex flex-col overflow-hidden border-b border-foreground">
        <SortableTable
          caption={
            <span className="block text-sm leading-relaxed text-muted">
              Hectáreas quemadas en España cada año, en las mismas fechas y en el año entero.
            </span>
          }
          columns={columns}
          rows={rows}
          rowKey={(y) => y.year}
          initialSort={{ column: "year", direction: "descending" }}
          footer={
            <tr>
              <FooterCell first>Media de {figures.span}</FooterCell>
              <FooterCell numeric>{formatHa(figures.mean)}</FooterCell>
              <FooterCell numeric>{formatHa(figures.yearMean)}</FooterCell>
            </tr>
          }
        />
      </div>
    </section>
  );
}

function HowToRead({ data, figures }: { data: BurnedArea; figures: BurnedFigures }) {
  const { source, year, weeks, history } = data;
  const { span, underMean, comparable } = figures;
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="como">
      <h2 id="como" className="text-2xl text-foreground">
        Cómo leer estas cifras
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          <Strong>Es una estimación.</Strong> EFFIS dibuja en imágenes de satélite el contorno de lo quemado, y personas de su equipo lo revisan.
          Cuenta los incendios de unas 30 hectáreas o más. Según{" "}
          <a href={source.method} target="_blank" rel="noreferrer" className="sv-link">
            su método
          </a>
          , así recoge cerca del 95 % de lo que arde en la Unión Europea.
        </li>
        <li>
          <Strong>No es la cifra oficial.</Strong> La estadística del Ministerio se hace con los datos de las comunidades autónomas, incluye los
          incendios pequeños y tarda más en salir. Está en{" "}
          <a href={OFFICIAL} target="_blank" rel="noreferrer" className="sv-link">
            su web
          </a>
          , con los grandes incendios y las cifras de cada comunidad. No las mezclamos con estas.
        </li>
        <li>
          <Strong>No dice cuántos incendios hubo ni por qué.</Strong> Los pequeños no se ven, así que contar los que salen en las imágenes
          engañaría. El satélite tampoco distingue un incendio forestal de una quema controlada.
        </li>
        <li>
          <Strong>Con qué se compara.</Strong> Con la media de los {Object.keys(history).length} años de {span}, sin contar {year}. Unos pocos años
          muy malos la suben{comparable && <>: {underMean} de ellos quedaron por debajo en estas fechas</>}.
        </li>
        <li>
          <Strong>Los años antiguos no son del todo iguales.</Strong> Desde 2018, EFFIS usa también imágenes más nítidas, en las que se ven
          incendios que antes se escapaban.
        </li>
        <li>
          <Strong>Las semanas empiezan el 1 de enero.</Strong> No van de lunes a domingo.
          {weeks.length < YEAR_WEEKS && <> Solo contamos las que ya han terminado: la que está en marcha no aparece, ni como un cero.</>} El 31 de
          diciembre no cae en ninguna y solo cuenta en el total del año.
        </li>
        <li>
          <Strong>Las cifras pueden cambiar.</Strong> EFFIS las corrige cuando tiene mejores imágenes. La fecha que da a cada incendio puede no ser
          la del día en que empezó.
        </li>
      </ul>
      <p className="mt-4 text-[15px] text-muted">
        Cuánto ha llovido y cómo está la sequía, en{" "}
        <Link to="/embalses" className="sv-link">
          Embalses
        </Link>
        .
      </p>
    </section>
  );
}

const Strong = ({ children }: { children: string }) => <strong className="font-semibold text-foreground">{children}</strong>;

function FiresSource({ data }: { data: BurnedArea }) {
  const { source, until, year } = data;
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Fuente: Sistema Europeo de Información sobre Incendios Forestales (EFFIS), del programa Copernicus de la Unión Europea,{" "}
        <a href={source.url} target="_blank" rel="noreferrer" className="sv-link">
          portal de estadísticas
        </a>
        , hasta el {dayText(until)} de {year}. © Unión Europea. Se puede reutilizar con licencia{" "}
        <a href={source.licenseUrl} target="_blank" rel="noreferrer" className="sv-link">
          {source.license}
        </a>
        , según sus{" "}
        <a href={source.terms} target="_blank" rel="noreferrer" className="sv-link">
          condiciones
        </a>
        . Hemos sumado las semanas, calculado las medias y redondeado las cifras del texto. La Unión Europea no participa en esta página ni la
        respalda.
      </p>
      <p>
        Nuestros datos: las hectáreas de cada semana y de cada año desde 2006{" "}
        <a href="/data/incendios.json" download className="sv-link">
          (JSON)
        </a>
        .
      </p>
    </div>
  );
}
