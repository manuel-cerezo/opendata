import { Suspense, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FooterCell, SortableTable, type Column } from "@/components/map/SortableTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import { track } from "@/lib/analytics";
import type { HousingValues } from "@/lib/api/vivienda";
import { formatDate } from "@/lib/format";
import { EURIBOR_PATH } from "@/lib/hipotecas";
import { lazyChart } from "@/lib/lazyChart";
import { periodText } from "@/lib/pagesSeo";
import { useHousingValues } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import {
  bubblePeak,
  extremes,
  formatPercent,
  formatValue,
  gapsText,
  housingDescription,
  housingFigures,
  housingProvinces,
  housingTitle,
  yearChangeText,
  type HousingProvince,
} from "@/lib/vivienda";

const HousingChart = lazyChart(() => import("@/components/vivienda/HousingChart"));

const LINK = "underline underline-offset-2 hover:text-accent";
const NO_DATA = "sin dato";

export default function ViviendaPage() {
  const { data, isError, error, refetch } = useHousingValues();
  useDocumentMeta(housingTitle(data), housingDescription(data));
  if (data) return <Content data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando el valor de la vivienda…" />;
}

function Content({ data }: { data: HousingValues }) {
  const quarter = periodText(data.quarters.at(-1)!);
  const spain = housingFigures(data.spain);
  const provinces = housingProvinces(data);
  const byValue = extremes(provinces, "value");
  const byChange = extremes(provinces, "change");
  const peak = bubblePeak(data, data.spain);
  const isRecord = spain.value != null && data.spain.every((v) => v == null || v <= spain.value!);

  return (
    <div>
      <PageHeader
        title="Cuánto vale la vivienda, provincia a provincia"
        description="El valor medio del metro cuadrado de la vivienda libre según las tasaciones, cada trimestre desde 1995, con los datos del Ministerio de Vivienda y Agenda Urbana."
      />

      <dl className="grid gap-x-8 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-2">
        {spain.value != null && <Figure value={formatValue(spain.value)} label={`de media en España, en ${quarter}`} />}
        {spain.change != null && <Figure value={formatPercent(spain.change)} label="en un año" />}
      </dl>

      {spain.value != null && peak && (
        <p className="mt-6 max-w-2xl text-[17px] leading-relaxed">
          En {quarter}, el metro cuadrado se tasó de media en{" "}
          <strong className="font-semibold">{formatValue(spain.value).replace("€/m²", "euros")}</strong>
          {spain.change != null && <>, {yearChangeText(spain.change)}</>}.{" "}
          {isRecord && "Es el valor más alto desde 1995. "}Antes de la crisis de 2008 llegó a <Value of={peak.value} />, en{" "}
          {periodText(peak.quarter)}.{" "}
          Son euros de cada momento, sin descontar lo que han subido los demás precios.
        </p>
      )}
      {byValue && byChange && (
        <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
          La provincia más cara es <strong className="font-semibold">{byValue[1].name}</strong> (
          <Value of={byValue[1].value!} />) y la más barata, <strong className="font-semibold">{byValue[0].name}</strong> (
          <Value of={byValue[0].value!} />). Donde más ha subido en un año es en {byChange[1].name} (
          <span className="whitespace-nowrap">{formatPercent(byChange[1].change!)}</span>), y donde menos, en{" "}
          {byChange[0].name} (<span className="whitespace-nowrap">{formatPercent(byChange[0].change!)}</span>).
        </p>
      )}

      <Evolution data={data} provinces={provinces} />

      <section className="mt-12" id="provincias" aria-labelledby="provincias-titulo">
        <h2 id="provincias-titulo" className="mb-2 text-2xl text-foreground">
          En cada provincia
        </h2>
        <div className="flex max-h-[38rem] flex-col overflow-hidden border-b border-foreground">
          <SortableTable
            caption={
              <span className="block text-sm leading-relaxed text-muted">
                Valor tasado medio de la vivienda libre en {quarter}, en euros por metro cuadrado construido, y el del
                mismo trimestre del año anterior. «Frente a España» es cuánto más cara o más barata es que la media.
              </span>
            }
            columns={COLUMNS}
            rows={provinces}
            rowKey={(p) => p.code}
            initialSort={{ column: "name", direction: "ascending" }}
            footer={
              <tr>
                <FooterCell first>España</FooterCell>
                <FooterCell numeric>{valueCell(spain.value)}</FooterCell>
                <FooterCell numeric>{valueCell(spain.yearAgo)}</FooterCell>
                <FooterCell numeric>{percentCell(spain.change)}</FooterCell>
                <FooterCell />
              </tr>
            }
          />
        </div>
      </section>

      <WhatItMeasures />
      <HousingSource data={data} quarter={quarter} />
    </div>
  );
}

/** A value inside a sentence, without breaking before its unit. */
const Value = ({ of }: { of: number }) => <span className="whitespace-nowrap">{formatValue(of)}</span>;

function Figure({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mb-1 whitespace-nowrap text-5xl font-medium leading-none tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

const valueCell = (value: number | null) => (value == null ? NO_DATA : formatValue(value));
const percentCell = (percent: number | null) => (percent == null ? NO_DATA : formatPercent(percent));

const COLUMNS: Column<HousingProvince>[] = [
  { key: "name", label: "Provincia", value: (p) => p.name },
  { key: "value", label: "Valor", numeric: true, value: (p) => p.value, render: (p) => valueCell(p.value) },
  { key: "yearAgo", label: "Hace un año", numeric: true, value: (p) => p.yearAgo, render: (p) => valueCell(p.yearAgo) },
  { key: "change", label: "En un año", numeric: true, value: (p) => p.change, render: (p) => percentCell(p.change) },
  { key: "againstSpain", label: "Frente a España", numeric: true, value: (p) => p.againstSpain, render: (p) => percentCell(p.againstSpain) },
];

/** The chart since 1995, with a province to choose. `?provincia=cadiz` opens it with that one. */
function Evolution({ data, provinces }: { data: HousingValues; provinces: HousingProvince[] }) {
  const [params] = useSearchParams();
  // Only in the state: writing it in the address would count as another page view.
  const [slug, setSlug] = useState(params.get("provincia") ?? "");
  const province = provinces.find((p) => p.slug === slug);
  const gaps = province && gapsText(data, data.provinces[province.code]);

  return (
    <section className="mt-12 scroll-mt-6" id="evolucion" aria-labelledby="evolucion-titulo">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id="evolucion-titulo" className="text-2xl text-foreground">
            Cómo ha cambiado desde 1995
          </h2>
          <p className="mt-1 text-muted">Euros por metro cuadrado, cada trimestre.</p>
        </div>
        <label className="flex flex-col gap-1 text-[15px] sm:flex-row sm:items-center sm:gap-2">
          Compara España con
          <select
            value={province?.slug ?? ""}
            onChange={(e) => {
              setSlug(e.target.value);
              track("housing_province_changed", { province: e.target.value || "none" });
            }}
            className="sv-select w-auto"
          >
            <option value="">Elige provincia</option>
            {provinces.map((p) => (
              <option key={p.code} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Suspense fallback={<div className="h-80" />}>
        <HousingChart
          data={data}
          province={province}
          label={`Valor tasado de la vivienda libre en España${province ? ` y en ${province.name}` : ""}, cada trimestre desde 1995`}
        />
      </Suspense>
      <div aria-live="polite">
        {province && (
          <p className="mt-3 max-w-2xl">
            {province.value == null ? (
              <>{province.name} no tiene dato del último trimestre.</>
            ) : (
              <>
                {province.name}: <strong className="font-semibold">{formatValue(province.value)}</strong>
                {province.change != null && <>, {yearChangeText(province.change)}</>}
                {province.againstSpain != null && <>. Frente a la media de España, {formatPercent(province.againstSpain)}</>}.
              </>
            )}
            {gaps && <span className="text-muted"> {gaps}</span>}
          </p>
        )}
      </div>
      <p className="mt-2 text-xs text-muted">
        Fuente: {data.source.publisher}, hasta {periodText(data.quarters.at(-1)!)}. Sin ajustar por la inflación.
      </p>
    </section>
  );
}

function WhatItMeasures() {
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="que-mide">
      <h2 id="que-mide" className="text-2xl text-foreground">
        Es lo que dicen las tasaciones, no lo que se paga
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          El <strong className="font-semibold text-foreground">valor de tasación</strong> es lo que un tasador calcula
          que vale una vivienda, normalmente porque alguien pide una hipoteca. El precio de venta puede ser otro, y
          muchas de las que se compran sin hipoteca no se tasan.
        </li>
        <li>
          Es la media de las viviendas libres (sin protección oficial), nuevas y usadas. El Ministerio da a cada zona y
          a cada tipo de vivienda el peso que tiene entre todas las que existen, para que la media no dependa de cuáles se
          hayan tasado ese trimestre. Dentro de una provincia, los valores cambian mucho de un barrio o de un pueblo a otro.
        </li>
        <li>
          El{" "}
          <Link to="/indicadores#vivienda" className={LINK}>
            índice de precios de vivienda del INE
          </Link>{" "}
          mide otra cosa: cuánto suben o bajan los precios que constan en las escrituras de compraventa, comparando
          viviendas parecidas. Dice el cambio, no cuántos euros cuesta el metro, y no baja a las provincias. Por eso los dos
          porcentajes no coinciden.
        </li>
        <li>
          Los euros son los de cada año. Como también han subido los sueldos y los demás precios, 2000 euros de 2008 no
          equivalen a 2000 de hoy.
        </li>
        <li>
          Si en un trimestre no hay tasaciones suficientes, el Ministerio no da el dato, y aquí se queda en blanco. Pasó en
          algunas provincias entre 2011 y 2013. Ceuta y Melilla empiezan en 2004.
        </li>
      </ul>
      <p className="mt-4 text-[15px] text-muted">
        Y para la hipoteca, mira{" "}
        <Link to={EURIBOR_PATH} className={LINK}>
          el Euríbor y el tipo medio de las hipotecas
        </Link>
        .
      </p>
    </section>
  );
}

function HousingSource({ data, quarter }: { data: HousingValues; quarter: string }) {
  const { source, updated } = data;
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Origen de los datos:{" "}
        <a href={source.url} target="_blank" rel="noreferrer" className={LINK}>
          {source.publisher}
        </a>
        , estadística de valor tasado de la vivienda, hasta {quarter}. Fichero del Ministerio actualizado el{" "}
        {formatDate(updated)}, publicado en{" "}
        <a href={source.catalog} target="_blank" rel="noreferrer" className={LINK}>
          datos.gob.es
        </a>{" "}
        con licencia{" "}
        <a href={source.licenseUrl} target="_blank" rel="noreferrer" className={LINK}>
          {source.license}
        </a>
        . Hemos redondeado los valores a euros y calculado los porcentajes. El Ministerio no participa en esta página ni la respalda.
      </p>
      <p>
        Nuestros datos: España y cada provincia, trimestre a trimestre{" "}
        <a href="/data/vivienda.json" download className={LINK}>
          (JSON)
        </a>
        .
      </p>
    </div>
  );
}
