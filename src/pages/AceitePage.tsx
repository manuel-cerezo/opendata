import { Suspense, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { SortableTable, type Column } from "@/components/map/SortableTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import { OIL_GRADES, type OilGrade } from "@/constants/oliveOil";
import {
  PERIODS,
  SHOWN_WEEKS,
  changeText,
  extremes,
  formatKilo,
  formatPrice,
  gapWeeks,
  oilDescription,
  oilFigures,
  oilMarkets,
  oilTitle,
  oilWeeks,
  weekOf,
  weekText,
  type OilMarket,
  type OilWeek,
  type Period,
} from "@/lib/aceite";
import type { OliveOilPrices } from "@/lib/api/aceite";
import { shortWeekText } from "@/lib/defunciones";
import { lazyChart } from "@/lib/lazyChart";
import { useOliveOil } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const OilChart = lazyChart(() => import("@/components/aceite/OilChart"));

const NO_DATA = "sin dato";

/** The regulation that says what Spain has to report: in bulk, at the mill and without VAT. */
const REGULATION = "https://www.boe.es/buscar/doc.php?id=DOUE-L-2017-81319";

const ABOUT: Record<OilGrade, string> = {
  extra: "El mejor. Sale de la aceituna solo con medios mecánicos, no tiene defectos de olor ni de sabor y su acidez es de 0,8 grados como mucho.",
  virgin: "Se obtiene igual, pero se le admite algún defecto leve y hasta 2 grados de acidez.",
  lampante: "Tiene defectos claros o más de 2 grados de acidez. No se vende así para comer: antes hay que refinarlo.",
};

export default function AceitePage() {
  const { data, isError, error, refetch } = useOliveOil();
  useDocumentMeta(oilTitle, oilDescription(data));
  if (data) return <Content data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando el precio del aceite…" />;
}

function Content({ data }: { data: OliveOilPrices }) {
  return (
    <div>
      <PageHeader
        title="Precio del aceite de oliva en origen"
        description="A cuánto se paga el aceite a granel cuando sale de la almazara, cada semana y por categoría. No es el precio del supermercado."
      />
      <Summary data={data} />
      <Evolution data={data} />
      <WeekByWeek data={data} />
      <Markets data={data} />
      <HowToRead data={data} />
      <OilSource data={data} />
    </div>
  );
}

function Summary({ data }: { data: OliveOilPrices }) {
  const last = data.weeks.at(-1)!;
  const { price, weekChange, yearChange } = oilFigures(data, "extra");
  const range = extremes(data, "extra");

  return (
    <>
      <p className="mb-4 text-muted">Precio medio en España en la semana {weekText(last)}, en euros por kilo:</p>
      <dl className="grid gap-x-8 gap-y-8 border-t border-foreground pt-4 sm:grid-cols-3">
        {OIL_GRADES.map(({ key, name }) => {
          const figures = oilFigures(data, key);
          return (
            <div key={key}>
              <dt className="font-semibold text-foreground">{name}</dt>
              <dd className="mt-2 whitespace-nowrap text-foreground">
                <span className="text-5xl font-medium leading-none tabular-nums">{figures.price == null ? NO_DATA : formatKilo(figures.price)}</span>
                {figures.price != null && <span className="text-lg"> €/kg</span>}
              </dd>
              <dd className="mt-2 text-sm text-muted">
                {figures.yearChange == null ? "Sin dato de hace un año" : sentence(changeText(figures.yearChange, "hace un año"))}
              </dd>
              <dd className="mt-2 text-sm text-muted">{ABOUT[key]}</dd>
            </div>
          );
        })}
      </dl>

      {price != null && (
        <p className="mt-8 max-w-2xl text-[17px] leading-relaxed">
          En la semana {weekText(last)}, el virgen extra se pagó de media a{" "}
          <strong className="font-semibold">{formatKilo(price)} euros el kilo</strong>
          {weekChange != null && <>, {changeText(weekChange, "la semana anterior")}</>}
          {yearChange != null && <>{weekChange == null ? ", " : " y "}{changeText(yearChange, "un año antes")}</>}.
          {range && (
            <>
              {" "}
              Desde 2004, lo más caro que ha estado es a {formatPrice(range.high.price)}, en la semana {weekText(range.high.week)}, y lo más
              barato, a {formatPrice(range.low.price)}, en la {weekText(range.low.week)}.
            </>
          )}
        </p>
      )}
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
        Es lo que se paga por el aceite <strong className="font-semibold">a granel, a la salida de la almazara y sin IVA</strong>. No es lo que
        cuesta una botella en la tienda: aún falta envasarlo, transportarlo y venderlo, y sumar los impuestos.
      </p>
    </>
  );
}

const sentence = (text: string) => text[0].toUpperCase() + text.slice(1);

function Evolution({ data }: { data: OliveOilPrices }) {
  const [period, setPeriod] = useState<Period>("all");
  const count = PERIODS.find((p) => p.key === period)!.weeks;
  const weeks = useMemo(() => oilWeeks(data, count), [data, count]);
  const hasGaps = gapWeeks(data).some((week) => week >= weeks[0].week);
  const when = `de la semana ${weekText(weeks[0].week)} a la ${weekText(weeks.at(-1)!.week)}`;

  return (
    <section className="mt-12 scroll-mt-6" id="evolucion" aria-labelledby="evolucion-titulo">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="evolucion-titulo" className="text-2xl text-foreground">
            Cómo ha cambiado
          </h2>
          <p className="mt-1 text-muted">Euros por kilo en origen, media de España de cada semana.</p>
        </div>
        <div role="group" aria-label="Periodo del gráfico" className="sv-segmented pointer-coarse:[--sv-touch-target:2.75rem]">
          {PERIODS.map((p) => (
            <button key={p.key} type="button" aria-pressed={p.key === period} onClick={() => setPeriod(p.key)} className="sv-segmented__option">
              {p.label}
            </button>
          ))}
        </div>
      </div>
      <Suspense fallback={<div className="h-96" />}>
        <OilChart
          weeks={weeks}
          label={`Precio en origen del aceite de oliva virgen extra, virgen y lampante en España, ${when}. Las cifras del último año están en la tabla de debajo.`}
        />
      </Suspense>
      <p className="mt-2 text-xs text-muted">
        Fuente: {data.source.publisher}, con los precios que comunica España. Son euros de cada momento, sin descontar la inflación: los de
        2004 valían más que los de ahora.
        {hasGaps && <> Donde la línea se corta, falta el dato de esa semana.</>}
      </p>
    </section>
  );
}

const WEEK_COLUMNS: Column<OilWeek>[] = [
  { key: "week", label: "Semana", value: (w) => w.week, render: (w) => <span className="whitespace-nowrap">{shortWeekText(weekOf(w.week))}</span> },
  ...OIL_GRADES.map(({ key, name }) => ({
    key,
    label: name,
    numeric: true,
    value: (w: OilWeek) => w[key],
    render: (w: OilWeek) => (w[key] == null ? NO_DATA : formatPrice(w[key])),
  })),
];

function WeekByWeek({ data }: { data: OliveOilPrices }) {
  return (
    <section className="mt-12" id="semanas" aria-labelledby="semanas-titulo">
      <h2 id="semanas-titulo" className="mb-2 text-2xl text-foreground">
        El último año, semana a semana
      </h2>
      <div className="flex max-h-[30rem] flex-col overflow-hidden border-b border-foreground">
        <SortableTable
          caption={<span className="block text-sm leading-relaxed text-muted">Precio medio en origen en España, en euros por kilo, de lunes a domingo.</span>}
          columns={WEEK_COLUMNS}
          rows={oilWeeks(data, SHOWN_WEEKS)}
          rowKey={(w) => w.week}
          initialSort={{ column: "week", direction: "descending" }}
        />
      </div>
    </section>
  );
}

function Markets({ data }: { data: OliveOilPrices }) {
  const last = data.weeks.at(-1)!;
  const columns: Column<OilMarket>[] = [
    { key: "name", label: "Mercado", value: (m) => m.name },
    ...OIL_GRADES.map(({ key, name }) => ({
      key,
      label: name,
      numeric: true,
      value: (m: OilMarket) => m[key]?.price ?? null,
      render: (m: OilMarket) => {
        const latest = m[key];
        if (!latest) return NO_DATA;
        return (
          <>
            {formatPrice(latest.price)}
            {latest.week !== last && <span className="block text-xs text-muted">{shortWeekText(weekOf(latest.week))}</span>}
          </>
        );
      },
    })),
  ];
  return (
    <section className="mt-12" id="mercados" aria-labelledby="mercados-titulo">
      <h2 id="mercados-titulo" className="mb-2 text-2xl text-foreground">
        En cada mercado
      </h2>
      <div className="flex flex-col overflow-hidden border-b border-foreground">
        <SortableTable
          caption={
            <span className="block text-sm leading-relaxed text-muted">
              Precio en origen en la semana {weekText(last)}, en euros por kilo. Si el último dato de un mercado es de otra semana, la fecha va
              debajo. «Sin dato» es que no comunica esa categoría o que no lo ha hecho en los últimos tres meses.
            </span>
          }
          columns={columns}
          rows={oilMarkets(data)}
          rowKey={(m) => m.code}
          initialSort={{ column: "name", direction: "ascending" }}
        />
      </div>
    </section>
  );
}

function HowToRead({ data }: { data: OliveOilPrices }) {
  const gaps = gapWeeks(data);
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="como">
      <h2 id="como" className="text-2xl text-foreground">
        Cómo leer estos precios
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          <Strong>Por kilo, no por litro.</Strong> A granel, el aceite se vende al peso. La fuente da el precio de 100 kilos y aquí lo dividimos
          entre 100. Un litro de aceite no pesa un kilo, así que estas cifras no se pueden comparar con la etiqueta de una botella.
        </li>
        <li>
          <Strong>La media la da España.</Strong> No la calculamos con los precios de los mercados de la tabla. Es la que el país comunica cada
          semana a la Comisión Europea, según un{" "}
          <a href={REGULATION} target="_blank" rel="noreferrer" className="sv-link">
            reglamento
          </a>{" "}
          que pide el precio a granel, a la salida de la almazara y sin IVA.
        </li>
        <li>
          <Strong>La campaña va de octubre a septiembre.</Strong> Es el año del aceite: empieza con la cosecha. Por eso la serie arranca en
          octubre de 2004, con la primera campaña completa de las tres categorías.
        </li>
        <li>
          <Strong>Sin descontar la inflación.</Strong> Un euro de 2004 compraba más cosas que uno de hoy. Comparar precios de hace muchos años
          exagera cuánto ha subido el aceite frente a lo demás.
        </li>
        {gaps.length > 0 && (
          <li>
            <Strong>Lo que falta se queda en blanco.</Strong> Desde 2004 no hay dato de {gaps.length === 1 ? "una semana" : `${gaps.length} semanas`}:{" "}
            {gaps.map((week) => shortWeekText(weekOf(week))).join("; ")}. No lo rellenamos.
          </li>
        )}
        <li>
          <Strong>No están todos los aceites.</Strong> Faltan los refinados y los de orujo, que también comunica España. El que en la tienda se
          llama solo «aceite de oliva» es una mezcla de refinado y virgen, y su precio no sale aquí.
        </li>
      </ul>
      <p className="mt-4 text-[15px] text-muted">
        Cuánto sube en general lo que compramos, en la inflación de{" "}
        <Link to="/indicadores#economia" className="sv-link">
          Indicadores
        </Link>
        .
      </p>
    </section>
  );
}

const Strong = ({ children }: { children: string }) => <strong className="font-semibold text-foreground">{children}</strong>;

function OilSource({ data }: { data: OliveOilPrices }) {
  const { source, weeks } = data;
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Fuente: {source.publisher},{" "}
        <a href={source.url} target="_blank" rel="noreferrer" className="sv-link">
          precios del aceite de oliva
        </a>{" "}
        de su portal de datos agroalimentarios, con los que comunica España, hasta la semana {weekText(weeks.at(-1)!)}. Se pueden reutilizar con
        licencia{" "}
        <a href={source.licenseUrl} target="_blank" rel="noreferrer" className="sv-link">
          {source.license}
        </a>
        , según su{" "}
        <a href={source.terms} target="_blank" rel="noreferrer" className="sv-link">
          aviso legal
        </a>
        . Hemos pasado los precios a euros por kilo, los hemos redondeado y hemos calculado los porcentajes. La Comisión no participa en esta
        página ni la respalda.
      </p>
      <p>
        Nuestros datos: la media de España de cada semana desde octubre de 2004 y el último precio de cada mercado, en euros por 100 kilos{" "}
        <a href="/data/aceite.json" download className="sv-link">
          (JSON)
        </a>
        .
      </p>
    </div>
  );
}
