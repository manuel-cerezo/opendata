import { Suspense, useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import { MIN_CASES } from "@/constants/crime";
import { track } from "@/lib/analytics";
import type { KnownCrime } from "@/lib/api/criminalidad";
import {
  CRIME_PLACES,
  SPAIN_PLACE,
  countsOf,
  crimeAndPeople,
  crimeByProvince,
  crimeByType,
  crimeDescription,
  crimeFigures,
  crimeSeries,
  crimeTitle,
  formatCases,
  formatChange,
  formatRate,
  isWholeYear,
  monthsText,
  placeBySlug,
  roundCases,
  type CrimeFigures,
  type CrimePlace,
} from "@/lib/criminalidad";
import { formatDate } from "@/lib/format";
import { lazyChart } from "@/lib/lazyChart";
import { useKnownCrime } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const CrimeChart = lazyChart(() => import("@/components/criminalidad/CrimeChart"));

/** Where the Ministry says why more sexual offences may be known, and what the figures of drugs are. */
const REPORT = {
  title: "balance del tercer trimestre de 2026",
  url: "https://estadisticasdecriminalidad.ses.mir.es/publico/portalestadistico/dam/jcr:7e822216-dc74-4504-b3ef-3ce9165dab57/Balance%20de%20Criminalidad%20Tercer%20Trimestre%202026.pdf",
};

export default function CriminalidadPage() {
  const { data, isError, error, refetch } = useKnownCrime();
  useDocumentMeta(crimeTitle, crimeDescription(data));
  if (data) return <Content data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando los delitos conocidos…" />;
}

/** `?provincia=soria` opens the page with that province. */
function Content({ data }: { data: KnownCrime }) {
  const [params] = useSearchParams();
  // Only in the state: writing it in the address would count as another page view.
  const [slug, setSlug] = useState(params.get("provincia"));
  const place = placeBySlug(slug);

  return (
    <div>
      <PageHeader
        title="Delitos conocidos por provincia"
        description="Cuántos delitos llegan a conocer los cuerpos policiales por cada 1.000 habitantes y cómo cambian en un año, con datos del Ministerio del Interior."
      />

      <label className="sv-label mb-6 flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-2">
        Ver los datos de
        <select
          value={place.slug}
          onChange={(e) => {
            setSlug(e.target.value);
            track("crime_province_changed", { province: e.target.value || "none" });
          }}
          className="sv-select w-full sm:w-auto"
        >
          <option value={SPAIN_PLACE.slug}>Toda España</option>
          {CRIME_PLACES.map((p) => (
            <option key={p.code} value={p.slug}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      <Summary data={data} place={place} />
      <Types data={data} place={place} />
      <Evolution data={data} place={place} />
      <Provinces data={data} />
      <HowToRead data={data} />
      <CrimeSource data={data} />
    </div>
  );
}

function Summary({ data, place }: { data: KnownCrime; place: CrimePlace }) {
  const counts = countsOf(data, place);
  const { cases, casesBefore, rate, rateBefore, change } = crimeFigures(data, counts);
  const moved = crimeAndPeople(counts);
  const figures: [value: string, label: string][] = [
    [formatRate(rate), `delitos conocidos por cada 1.000 habitantes ${place.inside}`],
    [formatRate(rateBefore), `en los mismos meses de ${data.year - 1}`],
    [change == null ? "Pocos casos" : formatChange(change), "es el cambio en un año"],
  ];

  return (
    <div aria-live="polite">
      <p className="mb-4 text-muted">
        {place.name}, {monthsText(data)} de {data.year}:
      </p>
      <dl className="grid gap-x-8 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-3">
        {figures.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mb-1 whitespace-nowrap text-5xl font-medium leading-none tabular-nums text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-8 max-w-2xl text-[17px] leading-relaxed">
        En esos meses se conocieron unos <strong className="font-semibold">{roundCases(cases)} delitos</strong> {place.inside}, frente a{" "}
        {roundCases(casesBefore)} un año antes ({formatChange(moved.cases)}). La población también cambió ({formatChange(moved.people)}), y por eso el
        número de delitos y los delitos por habitante no varían igual.
      </p>
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
        Son los delitos <strong className="font-semibold">que alguien denuncia o que descubren los cuerpos policiales</strong>, no todos los que
        ocurren. Los que nadie denuncia no salen aquí, y no se sabe cuántos son.
      </p>
      {!isWholeYear(data) && (
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
          El ministerio los suma desde el 1 de enero: no son los de un trimestre ni los de un año entero. Por eso los comparamos solo con los
          mismos meses de otros años.
        </p>
      )}
    </div>
  );
}

const Few = () => <span className="text-muted">pocos casos</span>;
const changeCell = ({ change }: CrimeFigures) => (change == null ? <Few /> : formatChange(change));

/**
 * Savia's sticky table, on purpose without the buttons that sort it: ordering the provinces or the offences
 * by their rate would make a ranking (OD-62).
 */
function FixedTable({ caption, head, long = false, children }: { caption: string; head: string[]; long?: boolean; children: ReactNode }) {
  return (
    <div className={`flex flex-col overflow-hidden border-b border-foreground ${long ? "max-h-[38rem]" : ""}`}>
      <p aria-hidden="true" className="pb-3 text-sm leading-relaxed text-muted">
        {caption}
      </p>
      <div className="sv-scrollbar--thin min-h-0 overflow-auto overscroll-contain" tabIndex={0} role="region" aria-label={caption}>
        <table className="sv-table sv-table--sticky">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {head.map((label, i) => (
                <th key={label} scope="col" className={`align-bottom ${i === 0 ? "" : "sv-table__num whitespace-normal"}`}>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          {children}
        </table>
      </div>
    </div>
  );
}

const Num = ({ children }: { children: ReactNode }) => <td className="sv-table__num whitespace-nowrap">{children}</td>;

/** The figures of a row, in the same order in both tables: first the two that fit in a phone. */
function FigureCells({ figures }: { figures: CrimeFigures }) {
  return (
    <>
      <Num>{formatRate(figures.rate)}</Num>
      <Num>{changeCell(figures)}</Num>
      <Num>{formatCases(figures.cases)}</Num>
      <Num>{formatCases(figures.casesBefore)}</Num>
      <Num>{formatRate(figures.rateBefore)}</Num>
    </>
  );
}

const headOf = (first: string, { year }: KnownCrime) => [
  first,
  `Por 1.000 hab., ${year}`,
  "En un año",
  `Delitos, ${year}`,
  `Delitos, ${year - 1}`,
  `Por 1.000 hab., ${year - 1}`,
];

const INDENT = ["", "", "pl-2 sm:pl-4", "pl-4 sm:pl-8"];

function Types({ data, place }: { data: KnownCrime; place: CrimePlace }) {
  const rows = useMemo(() => crimeByType(data, place), [data, place]);
  return (
    <section className="mt-12 scroll-mt-6" id="tipos" aria-labelledby="tipos-titulo">
      <h2 id="tipos-titulo" className="mb-2 text-2xl text-foreground">
        De qué delitos se trata, {place.inside}
      </h2>
      <FixedTable
        caption={`Delitos conocidos ${place.inside} ${monthsText(data)}, por tipo. El cambio es el de los delitos por habitante. Con menos de ${MIN_CASES} delitos en alguno de los dos años no damos el porcentaje: unos pocos de más o de menos lo mueven demasiado.`}
        head={headOf("Tipo de delito", data)}
      >
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row" className={`min-w-36 ${row.level < 2 ? "font-semibold" : "font-normal"}`}>
                <span className={`block ${INDENT[row.level]}`}>{row.name}</span>
              </th>
              <FigureCells figures={row} />
            </tr>
          ))}
        </tbody>
      </FixedTable>
      <ul className="mt-4 max-w-2xl list-disc space-y-2 pl-5 text-[15px] text-muted">
        <li>
          <Strong>Delitos contra la libertad sexual.</Strong> Que haya más conocidos no quiere decir por sí solo que ocurran más. El ministerio atribuye
          parte del aumento de estos años a una «mayor disposición de las víctimas a denunciar» (<Out href={REPORT.url}>{REPORT.title}</Out>). Los
          cometidos por internet no están en esa fila: van en «Los demás ciberdelitos».
        </li>
        <li>
          <Strong>Tráfico de drogas.</Strong> Casi nadie lo denuncia. Según el mismo balance, es «un indicador de actividad policial»: depende
          mucho de cuánto se persigue.
        </li>
        <li>
          <Strong>Hurtos y robos.</Strong> En un hurto no hay violencia ni se fuerza nada. En un robo, sí.
        </li>
        <li>
          <Strong>Los demás delitos fuera de internet.</Strong> Todo lo que el ministerio no detalla en el balance. Por ejemplo, daños, amenazas o
          delitos contra la seguridad vial.
        </li>
      </ul>
    </section>
  );
}

function Evolution({ data, place }: { data: KnownCrime; place: CrimePlace }) {
  const series = crimeSeries(data, place);
  const [first, last] = [series[0], series.at(-1)!];
  return (
    <section className="mt-12 scroll-mt-6" id="evolucion" aria-labelledby="evolucion-titulo">
      <h2 id="evolucion-titulo" className="text-2xl text-foreground">
        Desde {first.year}, {place.inside}
      </h2>
      <p className="mb-4 mt-1 max-w-2xl text-muted">
        Todos los delitos conocidos {monthsText(data)} de cada año, por cada 1.000 habitantes.
      </p>
      <Suspense fallback={<div className="h-72" />}>
        <CrimeChart
          data={data}
          place={place}
          label={`Delitos conocidos por cada 1.000 habitantes ${place.inside}, ${monthsText(data)} de cada año: ${formatRate(first.rate)} en ${first.year} y ${formatRate(last.rate)} en ${last.year}.`}
        />
      </Suspense>
      <p className="mt-2 max-w-2xl text-xs text-muted">
        Fuente: elaboración propia con datos del Ministerio del Interior y del INE. Solo el total: las tablas separan los delitos por internet desde
        finales de 2022, y antes de esa fecha los demás tipos no se pueden comparar.
      </p>
    </section>
  );
}

function Provinces({ data }: { data: KnownCrime }) {
  const provinces = useMemo(() => crimeByProvince(data), [data]);
  return (
    <section className="mt-12 scroll-mt-6" id="provincias" aria-labelledby="provincias-titulo">
      <h2 id="provincias-titulo" className="text-2xl text-foreground">
        En cada provincia
      </h2>
      <p className="mb-4 mt-2 max-w-2xl text-[17px] leading-relaxed">
        Van en orden alfabético, y no es una clasificación. Estas cifras no dicen dónde es más probable que te pase algo: se divide entre quienes{" "}
        <strong className="font-semibold">viven</strong> en la provincia, sin contar a turistas ni a quienes van a trabajar o a pasar el día. Donde hay
        muchos, salen más delitos por habitante.
      </p>
      <FixedTable
        caption={`Todos los delitos conocidos en cada provincia, en Ceuta y en Melilla, ${monthsText(data)}. El cambio es el de los delitos por habitante.`}
        head={headOf("Provincia", data)}
        long
      >
        <tbody>
          {provinces.map((p) => (
            <tr key={p.code}>
              <th scope="row">{p.name}</th>
              <FigureCells figures={p} />
            </tr>
          ))}
        </tbody>
        <tfoot className="font-medium">
          <tr>
            <th scope="row">España</th>
            <FigureCells figures={crimeFigures(data, data.spain)} />
          </tr>
        </tfoot>
      </FixedTable>
      <p className="mt-2 max-w-2xl text-xs text-muted">
        El total de España incluye {formatCases(data.abroad.now[0])} delitos que ocurrieron en el extranjero y que no son de ninguna provincia. Con ellos, la
        suma cuadra.
      </p>
    </section>
  );
}

function HowToRead({ data }: { data: KnownCrime }) {
  const { year } = data;
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="como">
      <h2 id="como" className="text-2xl text-foreground">
        Cómo leer estas cifras
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          <Strong>Conocido no es ocurrido.</Strong> Si la gente denuncia más, o si la policía investiga más, hay más delitos conocidos aunque
          ocurran los mismos. El ministerio dice que no se puede saber cuántos se quedan sin denunciar.
        </li>
        <li>
          <Strong>Quién los cuenta.</Strong> La Policía Nacional, la Guardia Civil, los Mossos d’Esquadra, la Ertzaintza, la Policía Foral de Navarra y
          las policías locales que envían sus datos.
        </li>
        <li>
          <Strong>Cómo se calcula.</Strong> Dividimos los delitos entre la población a 1 de enero de ese mismo año, según el INE, y multiplicamos por
          1.000. Los de {year}, entre la de {year}; los de {year - 1}, entre la de {year - 1}.
        </li>
        {!isWholeYear(data) && (
          <li>
            <Strong>No es una tasa anual.</Strong> Cuenta solo los delitos {monthsText(data)}. El ministerio, en sus notas, la convierte en anual, y por
            eso da un número mayor. No los compares entre sí.
          </li>
        )}
        <li>
          <Strong>Nuestro porcentaje no es el del ministerio.</Strong> El suyo es el cambio del número de delitos. El nuestro, el de los delitos por
          habitante. Si la población crece, el nuestro sale más bajo.
        </li>
        <li>
          <Strong>Con pocos casos, el porcentaje engaña.</Strong> Pasar de 2 a 4 es subir un 100 %. Por debajo de {MIN_CASES} delitos no lo damos. Por encima,
          fíjate también en el número: en las provincias pequeñas las cifras saltan más de un año a otro.
        </li>
        <li>
          <Strong>Lo último es provisional.</Strong> Los datos de {year} están «pendientes de consolidar», y los de los años anteriores ya vienen corregidos.
          Estas correcciones suelen mover el total de España menos de un 0,5 %.
        </li>
        <li>
          <Strong>Los datos no dicen por qué.</Strong> Que una cifra suba o baje no explica la causa, y aquí no la suponemos.
        </li>
      </ul>
      <p className="mt-4 text-[15px] text-muted">
        Más datos de cómo vivimos, en{" "}
        <Link to="/indicadores" className="sv-link">
          Indicadores
        </Link>
        .
      </p>
    </section>
  );
}

const Strong = ({ children }: { children: ReactNode }) => <strong className="font-semibold text-foreground">{children}</strong>;

function CrimeSource({ data }: { data: KnownCrime }) {
  const { source, updated } = data;
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Origen de los datos: {source.publisher}, <Out href={source.url}>{source.title}</Out>, tabla de provincias actualizada el {formatDate(updated)}. Se pueden
        reutilizar con sus <Out href={source.terms}>condiciones</Out>. Qué incluye cada tipo de delito, en su{" "}
        <Out href={source.method}>metodología</Out>.
      </p>
      <p>
        Población: elaboración propia con datos extraídos del sitio web del INE, <Out href="https://www.ine.es/">www.ine.es</Out>,{" "}
        <Out href={source.populationUrl}>Estadística Continua de Población</Out>, a 1 de enero de cada año.
      </p>
      <p>
        Qué hemos cambiado: hemos calculado los delitos por habitante y su cambio, y hemos acortado los nombres de los tipos. Ni el ministerio ni el INE
        participan en esta página ni la respaldan.
      </p>
      <p>
        Nuestros datos: España y cada provincia, por tipo de delito, y el total desde {data.years[0]}{" "}
        <a href="/data/criminalidad.json" download className="sv-link">
          (JSON)
        </a>
        .
      </p>
    </div>
  );
}

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="sv-link">
    {children}
  </a>
);
