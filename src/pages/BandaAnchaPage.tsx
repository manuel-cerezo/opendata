import { Suspense, useMemo, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { FooterCell, SortableTable, type Column } from "@/components/map/SortableTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import { TECHNOLOGIES } from "@/constants/broadband";
import type { Broadband } from "@/lib/api/bandaAncha";
import {
  adslStory,
  broadbandDescription,
  broadbandMonths,
  broadbandProvinces,
  broadbandTitle,
  broadbandYears,
  fibreExtremes,
  fibreOvertakesAdsl,
  formatFineMillions,
  formatMillions,
  formatRate,
  formatShare,
  formatThousands,
  provincesTogether,
  shareOf,
  totalLines,
  type BroadbandMonth,
  type BroadbandProvince,
} from "@/lib/bandaAncha";
import { formatDate } from "@/lib/format";
import { lazyChart } from "@/lib/lazyChart";
import { periodText } from "@/lib/pagesSeo";
import { useBroadband } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const BroadbandChart = lazyChart(() => import("@/components/banda-ancha/BroadbandChart"));

const NO_DATA = "sin dato";

export default function BandaAnchaPage() {
  const { data, isError, error, refetch } = useBroadband();
  useDocumentMeta(broadbandTitle, broadbandDescription(data));
  if (data) return <Content data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando las líneas de internet fijo…" />;
}

function Content({ data }: { data: Broadband }) {
  return (
    <div>
      <PageHeader
        title="Fibra, ADSL y cable: el internet fijo en España"
        description="Cuántas líneas hay contratadas de cada tecnología, cómo la fibra ha sustituido al ADSL y cómo está cada provincia, con datos de la CNMC."
      />
      <Summary data={data} />
      <Evolution data={data} />
      <Provinces data={data} />
      <HowToRead data={data} />
      <BroadbandSource data={data} />
    </div>
  );
}

function Summary({ data }: { data: Broadband }) {
  const months = broadbandMonths(data);
  const last = months.at(-1)!;
  const before = months.at(-121);
  const when = periodText(last.month);
  const fibre = shareOf(last, "fibre");
  const fibreBefore = before && shareOf(before, "fibre");
  const adslBefore = before && shareOf(before, "adsl");
  const overtakes = fibreOvertakesAdsl(data);
  const adsl = adslStory(data);

  return (
    <>
      <p className="mb-4 text-muted">España, en {when}:</p>
      <dl className="grid gap-x-8 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-3">
        {fibre != null && <Figure value={formatShare(fibre)} label="de las líneas de internet fijo son de fibra" />}
        <Figure value={formatMillions(totalLines(last))} label="de líneas contratadas, de todas las tecnologías" />
        <Figure value={formatRate(data.rate)} label="líneas por cada 100 habitantes" />
      </dl>

      {fibre != null && (
        <p className="mt-8 max-w-2xl text-[17px] leading-relaxed">
          De los {formatMillions(totalLines(last))} de líneas, <strong className="font-semibold">{formatMillions(last.fibre!)} son de fibra</strong>.
          {fibreBefore != null && adslBefore != null && (
            <>
              {" "}
              Diez años antes, la fibra era el {formatShare(fibreBefore)} y el ADSL, el {formatShare(adslBefore)}.
            </>
          )}
          {overtakes && <> La fibra adelantó al ADSL en {periodText(overtakes)}.</>}
        </p>
      )}
      {adsl && (
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
          El ADSL, que llega por el cable de cobre del teléfono, tuvo su máximo en {periodText(adsl.peak.month)}, con {formatMillions(adsl.peak.lines)} de
          líneas.
          {adsl.last.month !== last.month && (
            <>
              {" "}
              En {periodText(adsl.last.month)} quedaban unas {formatThousands(adsl.last.lines)}, y desde el mes siguiente la CNMC ya no da
              ninguna.
            </>
          )}
        </p>
      )}
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
        Son líneas <strong className="font-semibold">contratadas</strong>, de hogares y de empresas. No dicen a cuántos sitios llega la fibra ni
        cuántas casas tienen internet.
      </p>
    </>
  );
}

function Figure({ value, label }: { value: string; label: string }) {
  const [number, unit] = value.split(" ");
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mb-1 whitespace-nowrap leading-none text-foreground">
        <span className="text-5xl font-medium leading-none tabular-nums">{number}</span>
        {unit && <span className="text-lg"> {unit}</span>}
      </dd>
    </div>
  );
}

const YEAR_COLUMNS: Column<BroadbandMonth>[] = [
  { key: "month", label: "Mes", value: (m) => m.month, render: (m) => <span className="whitespace-nowrap">{periodText(m.month)}</span> },
  {
    key: "share",
    label: "Parte de fibra",
    numeric: true,
    value: (m) => shareOf(m, "fibre"),
    render: (m) => {
      const share = shareOf(m, "fibre");
      return share == null ? NO_DATA : formatShare(share);
    },
  },
  ...TECHNOLOGIES.map(({ key, name }) => ({
    key,
    label: name,
    numeric: true,
    value: (m: BroadbandMonth) => m[key],
    render: (m: BroadbandMonth) => (m[key] == null ? NO_DATA : formatFineMillions(m[key])),
  })),
];

function Evolution({ data }: { data: Broadband }) {
  const months = useMemo(() => broadbandMonths(data), [data]);
  const years = useMemo(() => broadbandYears(data), [data]);
  const from = periodText(months[0].month);
  const to = periodText(months.at(-1)!.month);

  return (
    <section className="mt-12 scroll-mt-6" id="evolucion" aria-labelledby="evolucion-titulo">
      <h2 id="evolucion-titulo" className="text-2xl text-foreground">
        Cómo la fibra ha sustituido al ADSL
      </h2>
      <p className="mb-4 mt-1 text-muted">Millones de líneas contratadas en España, mes a mes.</p>
      <Suspense fallback={<div className="h-96" />}>
        <BroadbandChart
          months={months}
          label={`Líneas de internet fijo en España por tecnología, de ${from} a ${to}, en millones. Las cifras de cada año están en la tabla de debajo.`}
        />
      </Suspense>
      <p className="mt-2 text-xs text-muted">
        Fuente: CNMC, hasta {to}. Donde un trazo empieza o se corta, la CNMC no da ese dato: no quiere decir que hubiera cero.
      </p>
      <div className="mt-8 flex max-h-[30rem] flex-col overflow-hidden border-b border-foreground">
        <SortableTable
          caption={
            <span className="block text-sm leading-relaxed text-muted">
              Líneas en España en diciembre de cada año y en el último mes, en millones. «Parte de fibra» es cuántas de cada 100 líneas son de
              fibra.
            </span>
          }
          columns={YEAR_COLUMNS}
          rows={years}
          rowKey={(m) => m.month}
          initialSort={{ column: "month", direction: "descending" }}
        />
      </div>
    </section>
  );
}

const PROVINCE_COLUMNS: Column<BroadbandProvince>[] = [
  { key: "name", label: "Provincia", value: (p) => p.name },
  { key: "fibre", label: "Parte de fibra", numeric: true, value: (p) => p.fibre, render: (p) => (p.fibre == null ? NO_DATA : formatShare(p.fibre)) },
  { key: "rate", label: "Líneas por 100 hab.", numeric: true, value: (p) => p.rate, render: (p) => formatRate(p.rate) },
  { key: "lines", label: "Líneas", numeric: true, value: (p) => p.lines, render: (p) => formatThousands(p.lines) },
];

function Provinces({ data }: { data: Broadband }) {
  const provinces = useMemo(() => broadbandProvinces(data), [data]);
  const range = fibreExtremes(provinces);
  const all = provincesTogether(data);

  return (
    <section className="mt-12 scroll-mt-6" id="provincias" aria-labelledby="provincias-titulo">
      <h2 id="provincias-titulo" className="text-2xl text-foreground">
        En cada provincia, en {data.year}
      </h2>
      {range && (
        <p className="mb-4 mt-2 max-w-2xl text-[17px] leading-relaxed">
          Donde más peso tiene la fibra es en <strong className="font-semibold">{range.high.name}</strong> ({formatShare(range.high.fibre!)} de las
          líneas) y donde menos, en <strong className="font-semibold">{range.low.name}</strong> ({formatShare(range.low.fibre!)}).
          {range.low.cable != null && <> Allí, el cable es el {formatShare(range.low.cable)}.</>}
        </p>
      )}
      <div className="flex max-h-[38rem] flex-col overflow-hidden border-b border-foreground">
        <SortableTable
          caption={
            <span className="block text-sm leading-relaxed text-muted">
              Líneas contratadas de internet fijo en {data.year}, de hogares y de empresas. «Parte de fibra» es cuántas de cada 100 líneas son
              de fibra. «Líneas por 100 hab.» cuenta las de todas las tecnologías.
            </span>
          }
          columns={PROVINCE_COLUMNS}
          rows={provinces}
          rowKey={(p) => p.code}
          initialSort={{ column: "name", direction: "ascending" }}
          footer={
            <tr>
              <FooterCell first>España</FooterCell>
              <FooterCell numeric>{formatShare(all.fibre)}</FooterCell>
              <FooterCell numeric>{formatRate(data.yearRate)}</FooterCell>
              <FooterCell numeric>{formatThousands(all.lines)}</FooterCell>
            </tr>
          }
        />
      </div>
      <p className="mt-2 text-xs text-muted">
        Fuente: CNMC, datos anuales de {data.year}. No se pueden comparar con los mensuales de arriba, que recogen menos operadores.
      </p>
    </section>
  );
}

function HowToRead({ data }: { data: Broadband }) {
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="como">
      <h2 id="como" className="text-2xl text-foreground">
        Cómo leer estas cifras
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          <Strong>Contratada no es disponible.</Strong> Una línea cuenta si alguien la tiene contratada. Que la fibra pase por una calle,
          aunque nadie la use, es la cobertura, y eso no sale aquí.
        </li>
        <li>
          <Strong>Tampoco son hogares.</Strong> Se cuentan juntas las líneas de las casas y las de las empresas. Una provincia con muchas
          oficinas o segundas viviendas puede tener más líneas por habitante sin que sus vecinos tengan más internet.
        </li>
        <li>
          <Strong>Dos medidas distintas.</Strong> La «parte de fibra» compara la fibra con las demás líneas. Las «líneas por cada 100 habitantes»
          comparan todas las líneas con la población. Una provincia puede ir alta en una y baja en la otra.
        </li>
        <li>
          <Strong>Qué es cada tecnología.</Strong> La fibra es la que llega hasta la casa (FTTH). El ADSL incluye el VDSL, que también va por el
          cobre del teléfono. El cable (HFC) combina fibra y cable coaxial. «Otras» es, sobre todo, el internet de casa que va por la red del
          móvil, y también el que llega por radio.
        </li>
        <li>
          <Strong>Los datos de cada mes y los de cada año no casan.</Strong> Cada mes informan menos operadores a la CNMC, y son datos
          provisionales. Por eso el total de las provincias de {data.year} es algo mayor que el de España en diciembre de ese año.
        </li>
        <li>
          <Strong>Algunos saltos no son altas.</Strong> En enero de 2014, 2023, 2024 y 2025 el total mensual sube o baja de golpe entre un 1 y un
          3 %. En esos meses cambia lo que recoge el fichero, por ejemplo, con más operadores pequeños.
        </li>
        <li>
          <Strong>Un hueco no es un cero.</Strong> La fibra empieza en 2010 en los datos de cada mes y «Otras», en 2014. Antes no hay dato, y
          lo dejamos en blanco.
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

const Strong = ({ children }: { children: string }) => <strong className="font-semibold text-foreground">{children}</strong>;

function BroadbandSource({ data }: { data: Broadband }) {
  const { source, updated } = data;
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Origen de los datos: {source.publisher}, CNMC|Data, conjuntos <Out href={source.url}>Telecomunicaciones Mensual</Out>, actualizado el{" "}
        {formatDate(updated.months)}, y <Out href={source.provincesUrl}>Telecomunicaciones Geográfico</Out>, actualizado el{" "}
        {formatDate(updated.provinces)}. Se pueden reutilizar con licencia <Out href={source.licenseUrl}>{source.license}</Out>, según sus{" "}
        <Out href={source.terms}>condiciones</Out>.
      </p>
      <p>
        Qué hemos cambiado: hemos sumado las líneas de todos los operadores, las hemos agrupado en cuatro tecnologías, hemos redondeado las cifras
        y hemos calculado los porcentajes. Las líneas por habitante salen de la población que usa la CNMC, la del INE a 1 de enero. La CNMC no
        participa en esta página ni la respalda.
      </p>
      <p>
        Nuestros datos: España, mes a mes, y cada provincia en {data.year}{" "}
        <a href="/data/banda-ancha.json" download className="sv-link">
          (JSON)
        </a>
        . Como derivan de los de la CNMC, el fichero, el gráfico y las tablas de esta página se comparten con la misma licencia,{" "}
        {source.license}.
      </p>
    </div>
  );
}

const Out = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="sv-link">
    {children}
  </a>
);
