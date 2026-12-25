import { Link, useParams } from "react-router-dom";
import { FooterCell, SortableTable, type Column } from "@/components/map/SortableTable";
import { ChangeStats, Evolution, PadronProvinceList, PadronSource, Sexes, Stat, WhatItCounts } from "@/components/padron/PadronParts";
import { ProvinceLinks } from "@/components/ProvinceLinks";
import { Breadcrumbs } from "@/components/ui/Breadcrumbs";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import type { Padron, PadronProvince } from "@/lib/api/padron";
import {
  PADRON_PATH,
  changeSince,
  formatPopulation,
  municipalityPath,
  municipalityRows,
  padronFigures,
  padronProvinceDescription,
  padronProvinces,
  padronProvinceTitle,
  peopleText,
  provinceBySlug,
  provinceSexes,
  roundPopulation,
  type MunicipalityRow,
} from "@/lib/padron";
import { usePadron, usePadronProvince } from "@/lib/queries";
import { formatChange } from "@/lib/unemployment";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function PadronProvinciaPage() {
  const { slug } = useParams<{ slug: string }>();
  const province = provinceBySlug(slug);
  const summary = usePadron();
  const municipalities = usePadronProvince(province?.code);
  const place = province && summary.data?.provinces[province.code];

  useDocumentMeta(
    province && place ? padronProvinceTitle(province.name, place, summary.data!.years.at(-1)!) : "Población por municipios",
    province && place ? padronProvinceDescription(province.name, place, summary.data!.years) : undefined,
  );

  if (!province) {
    return (
      <EmptyState title="No encontramos esa provincia">
        Busca la tuya en la{" "}
        <Link to={`${PADRON_PATH}#provincias`} className="sv-link text-accent">
          lista de provincias
        </Link>
        .
      </EmptyState>
    );
  }
  if (summary.data && municipalities.data) return <Sheet province={province} data={summary.data} municipalities={municipalities.data} />;
  const failed = summary.isError ? summary : municipalities.isError ? municipalities : null;
  if (failed) return <ErrorState message={failed.error!.message} onRetry={() => failed.refetch()} />;
  return <Spinner label="Cargando los municipios…" />;
}

interface SheetProps {
  province: { code: string; name: string };
  data: Padron;
  municipalities: PadronProvince;
}

function Sheet({ province: { code, name }, data, municipalities }: SheetProps) {
  const { years } = data;
  const { population, municipalities: count } = data.provinces[code];
  const figures = padronFigures(years, population)!;
  const rows = municipalityRows(municipalities);
  // Ceuta and Melilla.
  const single = count === 1;

  return (
    <div>
      <Breadcrumbs trail={[{ to: PADRON_PATH, label: "Población por municipios" }]} current={name} />
      <div className="mt-4">
        <PageHeader
          title={single ? `Cuánta gente vive en ${name}` : `Cuánta gente vive en cada municipio de ${name}`}
          description={
            `El 1 de enero de ${figures.year} había ${peopleText(figures.population)} empadronadas en ${name}` +
            (single ? ", que es un solo municipio." : `, en ${formatPopulation(count)} municipios.`)
          }
        />
      </div>

      <div className="grid gap-x-8 gap-y-6 grid-cols-2 sm:grid-cols-3">
        <Stat large label={`Habitantes a 1 de enero de ${figures.year}`} value={roundPopulation(figures.population)} />
        <ChangeStats figures={figures} format={roundPopulation} />
      </div>

      <Sexes people={figures.population} sexes={provinceSexes(municipalities)} year={figures.year} format={roundPopulation} heading="h2" />

      {!single && (
        <section className="mt-12" id="municipios" aria-labelledby="municipios-titulo">
          <h2 id="municipios-titulo" className="mb-2 text-2xl text-foreground">
            Sus municipios
          </h2>
          <div className="flex max-h-[38rem] flex-col overflow-hidden border-b border-foreground">
            <SortableTable
              caption={
                <span className="block text-sm leading-relaxed text-muted">
                  Habitantes a 1 de enero de {figures.year}, con su cambio en uno y en diez años. Pulsa en un municipio para ver su
                  evolución desde {figures.since}.
                </span>
              }
              columns={columns(figures.year)}
              rows={rows}
              rowKey={(m) => m.code}
              initialSort={{ column: "population", direction: "descending" }}
              footer={
                <tr>
                  <FooterCell first>Total</FooterCell>
                  <FooterCell numeric>{formatPopulation(figures.population)}</FooterCell>
                  <FooterCell numeric>{change(figures.yearPercent)}</FooterCell>
                  <FooterCell numeric>{change(changeSince(years, population, 10))}</FooterCell>
                </tr>
              }
            />
          </div>
        </section>
      )}

      <section className="mt-12">
        <h2 className="mb-3 text-2xl text-foreground">Cómo ha cambiado</h2>
        <Evolution years={years} population={population} label={`Población de ${name}, cada año desde ${figures.since}`} />
      </section>

      <ProvinceLinks name={name} current="padron" />

      <section className="mt-12">
        <h2 className="mb-4 text-2xl text-foreground">Otras provincias</h2>
        <PadronProvinceList provinces={padronProvinces(data)} current={code} />
      </section>

      <WhatItCounts />
      <PadronSource data={data} province={{ code, name }} />
    </div>
  );
}

const change = (percent: number | null) => (percent === null ? "sin dato" : formatChange(percent));

const columns = (year: number): Column<MunicipalityRow>[] => [
  {
    key: "name",
    label: "Municipio",
    value: (m) => m.name,
    render: (m) => (
      <Link to={municipalityPath(m.code)} className="sv-link">
        {m.name}
      </Link>
    ),
  },
  { key: "population", label: `Habitantes (${year})`, numeric: true, value: (m) => m.population, render: (m) => formatPopulation(m.population) },
  { key: "year", label: "En un año", numeric: true, value: (m) => m.year, render: (m) => change(m.year) },
  { key: "decade", label: "En diez años", numeric: true, value: (m) => m.decade, render: (m) => change(m.decade) },
];
