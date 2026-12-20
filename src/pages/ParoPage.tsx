import { Link } from "react-router-dom";
import { SortableTable } from "@/components/map/SortableTable";
import { AffiliatesEvolution, HowItsCounted, ParoEvolution, ParoFigures, ParoSource } from "@/components/paro/ParoParts";
import { ParoFooter, paroColumns, paroRows } from "@/components/paro/paroColumns";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import type { Affiliates, RegisteredUnemployment, UnemploymentMap } from "@/lib/api/paro";
import { paroProvincePath, paroSpainDescription, paroSpainTitle, registeredSentence, unemploymentProvinces, type UnemploymentProvince } from "@/lib/paro";
import { useAffiliates, useRegisteredUnemployment, useUnemploymentMap } from "@/lib/queries";
import { formatChange, monthAndYear, registeredFigures } from "@/lib/unemployment";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function ParoPage() {
  const registered = useRegisteredUnemployment();
  const rates = useUnemploymentMap();
  // The affiliates come in the prerendered page (see routes.tsx); without them, the page shows the rest.
  const affiliates = useAffiliates();
  const spain = registered.data ? registeredFigures(registered.data.months, registered.data.spain) : null;
  useDocumentMeta(
    spain ? paroSpainTitle(spain.month) : "Paro registrado por provincias",
    spain ? paroSpainDescription(spain) : undefined,
  );
  if (registered.data && rates.data && spain) return <Unemployment data={registered.data} rates={rates.data} affiliates={affiliates.data} />;
  const failed = registered.isError ? registered : rates.isError ? rates : null;
  if (failed) return <ErrorState message={failed.error!.message} onRetry={() => failed.refetch()} />;
  return <Spinner label="Cargando el paro…" />;
}

function Unemployment({ data, rates, affiliates }: { data: RegisteredUnemployment; rates: UnemploymentMap; affiliates?: Affiliates }) {
  const spain = registeredFigures(data.months, data.spain)!;
  const spainAffiliates = affiliates ? registeredFigures(affiliates.months, affiliates.spain) : null;
  const provinces = unemploymentProvinces(data, rates, affiliates);
  const byYear = [...provinces].sort((a, b) => a.figures.yearPercent - b.figures.yearPercent);
  const [falls, rises] = [byYear[0], byYear.at(-1)!];
  const last = data.months.at(-1)!;

  return (
    <div>
      <PageHeader title="El paro, provincia a provincia" description={registeredSentence(spain, "España")} />

      <ParoFigures figures={spain} rate={rates.spain} rates={rates} affiliates={spainAffiliates} />

      <p className="mt-6 max-w-2xl text-[17px] leading-relaxed">
        En un año, donde más ha bajado es en <ProvinceLink p={falls} /> y donde más ha subido, en <ProvinceLink p={rises} />.{" "}
        <Link to="/?capa=paro" className="font-semibold text-accent underline underline-offset-3">
          Míralo en el mapa
        </Link>
        .
      </p>

      <section className="mt-12" id="provincias">
        <h2 className="mb-2 text-2xl text-foreground">El paro en cada provincia</h2>
        <div className="flex max-h-[38rem] flex-col overflow-hidden border-b border-foreground">
          <SortableTable
            caption={
              <span className="block text-sm leading-relaxed text-muted">
                Paro registrado de {monthAndYear(last)}, con su cambio frente al mes anterior y al mismo mes del año
                anterior, y tasa de paro de la EPA. «Frente a la media» son los puntos por encima o por debajo de la de
                España.
                {affiliates && <> Afiliados a la Seguridad Social: media de {monthAndYear(affiliates.months.at(-1)!)}.</>} Pulsa
                en una provincia para ver cómo ha cambiado su paro mes a mes.
              </span>
            }
            columns={paroColumns(last, affiliates ? (affiliates.months.at(-1) ?? null) : undefined)}
            rows={paroRows(data, rates, affiliates)}
            rowKey={(p) => p.code}
            initialSort={{ column: "name", direction: "ascending" }}
            footer={<ParoFooter registered={data} rates={rates} affiliates={affiliates} />}
          />
        </div>
      </section>

      <ParoEvolution data={data} place="España" />

      {affiliates && <AffiliatesEvolution data={affiliates} place="España" />}

      <HowItsCounted />

      <ParoSource data={data} rates={rates} affiliates={affiliates} />
    </div>
  );
}

function ProvinceLink({ p }: { p: UnemploymentProvince }) {
  return (
    <>
      <Link to={paroProvincePath(p.name)} className="font-semibold underline underline-offset-3 hover:text-accent">
        {p.name}
      </Link>{" "}
      ({formatChange(p.figures.yearPercent)})
    </>
  );
}
