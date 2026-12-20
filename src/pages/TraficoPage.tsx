import { Suspense } from "react";
import { FooterCell, SortableTable, type Column } from "@/components/map/SortableTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import type { RoadDeaths } from "@/lib/api/trafico";
import { lazyChart } from "@/lib/lazyChart";
import { useRoadDeaths } from "@/lib/queries";
import {
  changeText,
  dayText,
  formatCount,
  lastMonth,
  monthName,
  provinceRows,
  shortChange,
  trafficDescription,
  trafficTitle,
  yearlyDeaths,
  type ProvinceRow,
} from "@/lib/trafico";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const MonthChart = lazyChart(() => import("@/components/trafico/MonthChart"));
const YearsChart = lazyChart(() => import("@/components/trafico/YearsChart"));

const LINK = "underline underline-offset-2 hover:text-accent";
const DGT_STATS = "https://www.dgt.es/menusecundario/dgt-en-cifras/";
const DATOS_GOB = "https://datos.gob.es/es/catalogo?publisher_display_name=Direcci%C3%B3n+General+de+Tr%C3%A1fico";
const REUSE_TERMS = "https://datos.gob.es/es/aviso-legal";

export default function TraficoPage() {
  const { data, isError, error, refetch } = useRoadDeaths();
  useDocumentMeta(trafficTitle(data), trafficDescription(data));
  if (data) return <Content data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando los datos de tráfico…" />;
}

function Content({ data }: { data: RoadDeaths }) {
  const { year, spain, until } = data;
  const day = dayText(until, false);
  const { month, complete } = lastMonth(data);
  const years = yearlyDeaths(data);
  const [first, last] = [years[0], years.at(-1)!];

  const figures: [value: string, label: string][] = [
    [formatCount(spain.deaths.current), `muertos en ${year}, hasta el ${day}`],
    [formatCount(spain.fatalCrashes.current), "accidentes con algún muerto"],
    [formatCount(spain.hospitalized.current), "heridos ingresados en un hospital"],
  ];

  return (
    <div>
      <PageHeader
        title="Muertos en la carretera"
        description="Cuántas personas mueren en las carreteras de España, mes a mes y provincia a provincia, con los datos de la Dirección General de Tráfico (DGT)."
      />

      <dl className="grid gap-x-8 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-3">
        {figures.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mb-1 whitespace-nowrap font-heading text-5xl font-medium leading-none tabular-nums text-foreground">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 max-w-2xl text-[17px] leading-relaxed">
        En {year}, hasta el {day}, han muerto{" "}
        <strong className="font-semibold">{formatCount(spain.deaths.current)} personas</strong> en las carreteras
        interurbanas de España: {changeText(spain.deaths, `en los mismos días de ${year - 1}`)}. Los heridos que han
        tenido que ingresar en un hospital son {formatCount(spain.hospitalized.current)},{" "}
        {changeText(spain.hospitalized, `un año antes`)}.
      </p>
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
        Son las cifras provisionales que la DGT publica cada día: cuentan a quien muere en las 24 horas siguientes al
        accidente, fuera de las calles de las ciudades.
      </p>

      <section className="mt-12" aria-labelledby="meses">
        <h2 id="meses" className="text-2xl text-foreground">
          Mes a mes
        </h2>
        <p className="mb-4 mt-1 max-w-2xl text-muted">
          Muertos cada mes de {year}, junto a los del mismo mes de {year - 1}.
          {!complete && (
            <>
              {" "}
              {capitalize(monthName(month))} llega solo hasta el día {Number(until.slice(8))}.
            </>
          )}
        </p>
        <Suspense fallback={<div className="h-75" />}>
          <MonthChart data={data} label={`Muertos en carretera cada mes de ${year} y de ${year - 1}`} />
        </Suspense>
        <p className="mt-2 text-xs text-muted">
          Fuente: DGT, datos provisionales a 24 horas en vías interurbanas hasta el {dayText(until)}.
        </p>
      </section>

      <section className="mt-12" aria-labelledby="años">
        <h2 id="años" className="text-2xl text-foreground">
          Desde {first.year}
        </h2>
        <p className="mb-4 mt-1 max-w-2xl text-muted">
          En {first.year} murieron {formatCount(first.deaths)} personas en las carreteras interurbanas; en {last.year},{" "}
          {formatCount(last.deaths)}
          {last.provisional ? " (dato provisional)" : ""}. Muertos de cada año completo, contados igual: a 24 horas.
        </p>
        <Suspense fallback={<div className="h-70" />}>
          <YearsChart data={data} label={`Muertos en carreteras interurbanas cada año desde ${first.year}`} />
        </Suspense>
        <p className="mt-2 text-xs text-muted">
          Fuente: DGT, series históricas del anuario estadístico de {data.yearbook.year}
          {data.provisional.length > 0 && <> y, para {data.provisional.join(" y ")}, datos provisionales</>}.
        </p>
      </section>

      <section className="mt-12" id="provincias" aria-labelledby="provincias-titulo">
        <h2 id="provincias-titulo" className="mb-2 text-2xl text-foreground">
          Provincia a provincia
        </h2>
        <div className="flex max-h-[38rem] flex-col overflow-hidden border-b border-foreground">
          <SortableTable
            caption={
              <span className="block text-sm leading-relaxed text-muted">
                Muertos en carreteras interurbanas en {year} hasta el {day} y en los mismos días de {year - 1}, a 24
                horas. Las dos últimas columnas son las cifras definitivas de {data.yearbook.year}: muertos a 30 días y
                accidentes con víctimas, también en las calles de las ciudades.
              </span>
            }
            columns={columns(data)}
            rows={provinceRows(data)}
            rowKey={(p) => p.code}
            initialSort={{ column: "name", direction: "ascending" }}
            footer={<SpainRow data={data} />}
          />
        </div>
      </section>

      <HowItsCounted data={data} />
      <TermsOfUse />
      <TrafficSource data={data} />
    </div>
  );
}

function columns({ year, yearbook }: RoadDeaths): Column<ProvinceRow>[] {
  return [
    { key: "name", label: "Provincia", value: (p) => p.name },
    { key: "current", label: `Muertos en ${year}`, numeric: true, value: (p) => p.deaths.current, render: (p) => formatCount(p.deaths.current) },
    { key: "previous", label: "Hace un año", numeric: true, value: (p) => p.deaths.previous, render: (p) => formatCount(p.deaths.previous) },
    {
      key: "change",
      label: "Diferencia",
      numeric: true,
      value: (p) => p.deaths.current - p.deaths.previous,
      render: (p) => shortChange(p.deaths),
    },
    {
      key: "yearbookDeaths",
      label: `Muertos en ${yearbook.year}`,
      numeric: true,
      value: (p) => p.yearbookDeaths,
      render: (p) => formatCount(p.yearbookDeaths),
    },
    {
      key: "yearbookCrashes",
      label: `Accidentes en ${yearbook.year}`,
      numeric: true,
      value: (p) => p.yearbookCrashes,
      render: (p) => formatCount(p.yearbookCrashes),
    },
  ];
}

function SpainRow({ data }: { data: RoadDeaths }) {
  const { deaths } = data.spain;
  return (
    <tr>
      <FooterCell first>España</FooterCell>
      <FooterCell numeric>{formatCount(deaths.current)}</FooterCell>
      <FooterCell numeric>{formatCount(deaths.previous)}</FooterCell>
      <FooterCell numeric>{shortChange(deaths)}</FooterCell>
      <FooterCell numeric>{formatCount(data.yearbook.deaths.at(-1)!)}</FooterCell>
      <FooterCell numeric>{formatCount(data.yearbook.crashes.at(-1)!)}</FooterCell>
    </tr>
  );
}

function HowItsCounted({ data }: { data: RoadDeaths }) {
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="como">
      <h2 id="como" className="text-2xl text-foreground">
        Cómo se cuenta
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          Cada día, la DGT cuenta los muertos en las carreteras interurbanas (fuera de las ciudades) en las 24 horas
          siguientes al accidente. Son datos provisionales: pueden cambiar cuando se cierre el año.
        </li>
        <li>
          Las cifras definitivas salen en el anuario del año siguiente. Cuentan también las calles de las ciudades y a
          quien muere en los 30 días siguientes, así que son más altas: en {data.yearbook.year},{" "}
          {formatCount(data.yearbook.deaths.at(-1)!)} muertos en España, frente a{" "}
          {formatCount(data.months[data.yearbook.year]?.reduce((a, b) => a + b, 0) ?? 0)} a 24 horas en vías
          interurbanas.
        </li>
        <li>
          Un accidente con víctimas es el que deja al menos un muerto o un herido. Los heridos hospitalizados son los
          que pasan más de 24 horas ingresados.
        </li>
        <li>
          Cuando la cifra del año anterior pasa de 100, la diferencia va en porcentaje; si no, en número de muertos,
          como hace la DGT.
        </li>
      </ul>
    </section>
  );
}

/**
 * The general conditions of reuse under which the DGT publishes these data in datos.gob.es
 * (Ley 37/2007 and Real Decreto 1495/2011), and how this page meets them.
 */
function TermsOfUse() {
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="condiciones">
      <h2 id="condiciones" className="text-2xl text-foreground">
        Condiciones de uso
      </h2>
      <p className="mt-3 text-muted">
        La DGT publica estos datos en{" "}
        <a href={DATOS_GOB} target="_blank" rel="noreferrer" className={LINK}>
          datos.gob.es
        </a>
        , el catálogo de datos abiertos del Gobierno, con las{" "}
        <a href={REUSE_TERMS} target="_blank" rel="noreferrer" className={LINK}>
          condiciones generales de reutilización
        </a>{" "}
        (Ley 37/2007 y Real Decreto 1495/2011). Cualquiera puede usarlos, también para fines comerciales, gratis y sin
        pedir permiso, siempre que:
      </p>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>cite a la DGT como fuente y la fecha de la última actualización;</li>
        <li>no cambie el sentido de los datos ni los presente de forma engañosa;</li>
        <li>no dé a entender que la DGT respalda, patrocina o participa en lo que hace con ellos.</li>
      </ul>
      <p className="mt-3 text-muted">
        Aquí las cumplimos así: citamos a la DGT y la fecha bajo cada gráfico y al pie de la página; las sumas de cada
        año y las diferencias son nuestras, hechas con sus cifras sin cambiarlas; y esta página no es de la DGT ni
        cuenta con su respaldo. Si reutilizas nuestro JSON, se aplican las mismas condiciones.
      </p>
    </section>
  );
}

function TrafficSource({ data }: { data: RoadDeaths }) {
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Origen de los datos:{" "}
        <a href={DGT_STATS} target="_blank" rel="noreferrer" className={LINK}>
          Dirección General de Tráfico (DGT)
        </a>
        , informe diario de siniestralidad a 24 horas en vías interurbanas (datos provisionales hasta el{" "}
        {dayText(data.until)}) y series históricas del anuario estadístico de accidentes de {data.yearbook.year}. Los
        publica también en{" "}
        <a href={DATOS_GOB} target="_blank" rel="noreferrer" className={LINK}>
          datos.gob.es
        </a>
        , con sus condiciones generales de reutilización. Esta página no es de la DGT ni cuenta con su respaldo.
      </p>
      <p>
        Nuestros datos: los meses desde {Object.keys(data.months)[0]}, España y cada provincia{" "}
        <a href="/data/trafico.json" download className={LINK}>
          (JSON)
        </a>
        .
      </p>
    </div>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
