import { Suspense, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { Padron, PadronSeries, PadronSexes } from "@/lib/api/padron";
import { formatDate } from "@/lib/format";
import { lazyChart } from "@/lib/lazyChart";
import { formatPopulation, padronProvincePath, roundPopulation, sexFigures, type PadronFigures, type PadronProvinceSummary } from "@/lib/padron";
import { formatChange } from "@/lib/unemployment";

const PadronChart = lazyChart(() => import("./PadronChart"));

/** Savia's figure (sv-stat): the label, the value and what it means. */
export function Stat({ label, value, note, large = false }: { label: string; value: ReactNode; note?: ReactNode; large?: boolean }) {
  return (
    <dl className={`sv-stat ${large ? "sv-stat--lg col-span-2 sm:col-span-1" : ""}`}>
      <dt className="sv-stat__label">{label}</dt>
      <dd className="sv-stat__value">{value}</dd>
      {note && <dd className="sv-stat__note">{note}</dd>}
    </dl>
  );
}

/** The change in a year and since the first figure, next to the people of the last year. */
export function ChangeStats({ figures, format }: { figures: PadronFigures; format: (people: number) => string }) {
  const { yearChange, yearPercent, since, sincePercent, year } = figures;
  return (
    <>
      <Stat
        label="En un año"
        value={yearPercent === null ? "sin dato" : formatChange(yearPercent)}
        note={yearChange === null ? `No hay dato de ${year - 1}` : `${yearChange > 0 ? "+" : yearChange < 0 ? "−" : ""}${format(Math.abs(yearChange))} personas`}
      />
      {sincePercent !== null && since < year - 1 && <Stat label={`Desde ${since}`} value={formatChange(sincePercent)} note={`En ${year - since} años`} />}
    </>
  );
}

interface SexesProps {
  /** People of the last year. */
  people: number;
  sexes: PadronSexes;
  year: number;
  format?: (people: number) => string;
  /** Level of its heading in the page. */
  heading?: "h2" | "h3";
}

/** The men and women of the last year. Without a figure, or when they don't add up, it says so. */
export function Sexes({ people, sexes, year, format = formatPopulation, heading: Heading = "h3" }: SexesProps) {
  const figures = sexFigures(people, sexes);
  const note = (percent: number | null) => percent !== null && `${percentFmt.format(percent)} % de los habitantes`;
  return (
    <section className={Heading === "h2" ? "mt-12" : "mt-8"} aria-labelledby="hombres-y-mujeres">
      <Heading id="hombres-y-mujeres" className={`mb-3 ${Heading === "h2" ? "text-2xl" : "text-xl"} text-foreground`}>
        Hombres y mujeres
      </Heading>
      {figures ? (
        <>
          <div className="grid max-w-2xl grid-cols-2 gap-x-8 gap-y-6">
            <Stat label={`Hombres en ${year}`} value={format(figures.men)} note={note(figures.menPercent) || undefined} />
            <Stat label={`Mujeres en ${year}`} value={format(figures.women)} note={note(figures.womenPercent) || undefined} />
          </div>
          {figures.menPercent === null && (
            <p className="mt-3 max-w-2xl text-muted">
              Las cifras del INE no cuadran: hombres y mujeres suman {formatPopulation(figures.men + figures.women)}, y el total de
              habitantes es {formatPopulation(people)}.
            </p>
          )}
        </>
      ) : (
        <p className="max-w-2xl text-muted">No tenemos cuántos eran hombres y cuántos mujeres en {year}.</p>
      )}
    </section>
  );
}

const percentFmt = new Intl.NumberFormat("es-ES", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** The chart, only in the browser, with the space it takes. */
export function Evolution({ years, population, label }: { years: number[]; population: PadronSeries; label: string }) {
  return (
    <Suspense fallback={<div className="h-[300px]" />}>
      <PadronChart years={years} population={population} label={label} />
    </Suspense>
  );
}

/** Every province, each to its page, with its people. */
export function PadronProvinceList({ provinces, current }: { provinces: PadronProvinceSummary[]; current?: string }) {
  return (
    <ul className="grid grid-cols-1 gap-x-5 border-t border-foreground min-[420px]:grid-cols-2 sm:gap-x-8 lg:grid-cols-3">
      {provinces.map((p) => (
        <li key={p.code}>
          <Link
            to={padronProvincePath(p.name)}
            aria-current={p.code === current ? "page" : undefined}
            className="flex items-baseline justify-between gap-2 border-b border-border py-2 hover:bg-land aria-[current=page]:bg-land"
          >
            <span className="text-lg font-medium leading-tight text-foreground">{p.name}</span>
            <span className="whitespace-nowrap text-sm tabular-nums text-muted">{roundPopulation(p.population.at(-1)!)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** What the padrón counts, shared by /padron and the provinces. */
export function WhatItCounts() {
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="que-cuenta">
      <h2 id="que-cuenta" className="text-2xl text-foreground">
        Qué cuenta el padrón
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          Cuenta a quien está <strong className="font-semibold text-foreground">empadronado</strong> en cada municipio el 1 de
          enero, según el ayuntamiento y el INE. Quien vive en un sitio y está empadronado en otro cuenta en el segundo.
        </li>
        <li>
          Son las cifras oficiales de población, definitivas: salen una vez al año, en diciembre. No coinciden del todo con la{" "}
          <Link to="/indicadores#demografia" className="sv-link">
            población residente
          </Link>
          , que el INE calcula de otra forma y publica más a menudo.
        </li>
        <li>La serie empieza en 1996, con datos del 1 de mayo. En 1997 no hubo revisión: ese año no existe, y el gráfico pasa por encima.</li>
        <li>
          Algunos municipios son más nuevos, porque antes eran parte de otro, y unos pocos se han unido. Su serie empieza o acaba
          ese año, sin rellenar lo que falta. Si un municipio se divide, su población baja de golpe sin que nadie se haya ido.
        </li>
      </ul>
    </section>
  );
}

/** Who publishes the figures, of when, and our files. */
export function PadronSource({ data, province }: { data: Padron; province?: { code: string; name: string } }) {
  const { source, updated, years } = data;
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Fuente:{" "}
        <a href={source.url} target="_blank" rel="noreferrer" className="sv-link">
          {source.publisher}, {source.title}
        </a>
        , a 1 de enero de {years.at(-1)}.{" "}
        <a href={source.table} target="_blank" rel="noreferrer" className="sv-link">
          Tabla
        </a>{" "}
        actualizada el {formatDate(updated)}, con licencia{" "}
        <a href={source.licenseUrl} target="_blank" rel="noreferrer" className="sv-link">
          {source.license}
        </a>
        . Elaboración propia con datos extraídos del sitio web del INE: www.ine.es. Las sumas por provincia y los porcentajes son nuestros.
      </p>
      <p>
        Nuestros datos: España y cada provincia{" "}
        <a href="/data/padron.json" download className="sv-link">
          (JSON)
        </a>
        {province && (
          <>
            {" "}
            y los municipios de {province.name}, año a año{" "}
            <a href={`/data/padron/${province.code}.json`} download className="sv-link">
              (JSON)
            </a>
          </>
        )}
        .
      </p>
    </div>
  );
}
