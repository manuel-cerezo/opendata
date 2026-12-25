import { useRef } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MunicipalitySearch } from "@/components/padron/MunicipalitySearch";
import { MunicipalitySheet } from "@/components/padron/MunicipalitySheet";
import { Evolution, PadronProvinceList, PadronSource, WhatItCounts } from "@/components/padron/PadronParts";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import type { Padron, RankedMunicipality } from "@/lib/api/padron";
import {
  formatPopulation,
  municipalityDescription,
  municipalityPath,
  municipalityTitle,
  padronDescription,
  padronFigures,
  padronProvinces,
  padronTitle,
  provinceOf,
  roundPopulation,
} from "@/lib/padron";
import { usePadron, usePadronProvince } from "@/lib/queries";
import { formatChange } from "@/lib/unemployment";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

/** The search, the municipality of `?m=28079`, and the largest and smallest of Spain. */
export default function PadronPage() {
  const [params] = useSearchParams();
  const code = params.get("m") ?? undefined;
  const province = code && /^\d{5}$/.test(code) ? provinceOf(code) : undefined;
  const summary = usePadron();
  const municipalities = usePadronProvince(province?.code);
  const chosen = useRef(false);

  const found = code ? municipalities.data?.municipalities[code] : undefined;
  const figures = found && padronFigures(municipalities.data!.years, found[1]);
  useDocumentMeta(
    found && figures ? municipalityTitle(found[0], figures) : padronTitle(summary.data),
    found && figures ? municipalityDescription(found[0], province!.name, figures) : padronDescription(summary.data),
  );

  function sheet() {
    if (!code) return null;
    if (found) return <MunicipalitySheet key={code} code={code} data={municipalities.data!} focus={chosen.current} />;
    if (province && municipalities.isPending) return <Spinner label="Cargando el municipio…" />;
    if (province && municipalities.isError) return <ErrorState message={municipalities.error.message} onRetry={() => municipalities.refetch()} />;
    return <EmptyState title="No encontramos ese municipio">Búscalo por su nombre aquí arriba.</EmptyState>;
  }

  return (
    <div>
      <PageHeader
        title="Cuánta gente vive en cada municipio"
        description="La población de los municipios de España según el padrón, año a año desde 1996, con las cifras oficiales del INE."
      />
      <MunicipalitySearch current={code} onChoose={() => (chosen.current = true)} />
      {sheet()}
      {summary.data ? (
        <Overview data={summary.data} />
      ) : summary.isError ? (
        <ErrorState message={summary.error.message} onRetry={() => summary.refetch()} />
      ) : (
        <Spinner label="Cargando el padrón…" />
      )}
    </div>
  );
}

function Overview({ data }: { data: Padron }) {
  const { years, spain, largest, smallest } = data;
  const figures = padronFigures(years, spain.population)!;
  return (
    <>
      <section className="mt-12" aria-labelledby="espana">
        <h2 id="espana" className="text-2xl text-foreground">
          En toda España
        </h2>
        <p className="mt-2 mb-4 max-w-2xl text-[17px] leading-relaxed">
          El 1 de enero de {figures.year} había{" "}
          <strong className="font-semibold">{roundPopulation(figures.population)} de personas</strong> empadronadas en{" "}
          {formatPopulation(spain.municipalities)} municipios
          {figures.yearPercent !== null && <>: {formatChange(figures.yearPercent)} en un año</>}
          {figures.sincePercent !== null && (
            <>
              {" "}
              y {formatChange(figures.sincePercent)} desde {figures.since}
            </>
          )}
          .
        </p>
        <Evolution years={years} population={spain.population} label={`Población de España, cada año desde ${figures.since}`} />
      </section>

      <section className="mt-12 grid gap-x-10 gap-y-10 md:grid-cols-2">
        <Ranking title="Los más grandes" rows={largest} />
        <Ranking title="Los más pequeños" rows={smallest} />
      </section>

      <section className="mt-12 scroll-mt-4" id="provincias" aria-labelledby="provincias-titulo">
        <h2 id="provincias-titulo" className="text-2xl text-foreground">
          Por provincias
        </h2>
        <p className="mt-1 mb-4 text-muted">Con los habitantes de cada una. Dentro, la lista de todos sus municipios.</p>
        <PadronProvinceList provinces={padronProvinces(data)} />
      </section>

      <WhatItCounts />
      <PadronSource data={data} />
    </>
  );
}

function Ranking({ title, rows }: { title: string; rows: RankedMunicipality[] }) {
  return (
    <div>
      <h2 className="border-b border-foreground pb-1 text-2xl text-foreground">{title}</h2>
      <ol>
        {rows.map(([code, name, population]) => (
          <li key={code} className="flex items-baseline justify-between gap-4 border-b border-border py-2">
            <span className="min-w-0">
              <Link to={municipalityPath(code)} className="sv-link font-semibold">
                {name}
              </Link>
              {provinceOf(code)!.name !== name && <span className="text-sm text-muted"> {provinceOf(code)!.name}</span>}
            </span>
            <span className="whitespace-nowrap tabular-nums">{formatPopulation(population)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
