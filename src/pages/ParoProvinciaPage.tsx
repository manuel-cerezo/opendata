import { Link, useParams } from "react-router-dom";
import { ProvinceLinks } from "@/components/ProvinceLinks";
import { AffiliatesEvolution, HowItsCounted, ParoEvolution, ParoFigures, ParoProvinceList, ParoSource } from "@/components/paro/ParoParts";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import type { Affiliates, RegisteredUnemployment, UnemploymentMap } from "@/lib/api/paro";
import { PARO_PATH, paroProvinceDescription, paroProvinceTitle, registeredSentence, unemploymentProvinces, type UnemploymentProvince } from "@/lib/paro";
import { useAffiliates, useRegisteredUnemployment, useUnemploymentMap } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function ParoProvinciaPage() {
  const { slug } = useParams<{ slug: string }>();
  const registered = useRegisteredUnemployment();
  const rates = useUnemploymentMap();
  const affiliates = useAffiliates();
  const provinces = registered.data ? unemploymentProvinces(registered.data, rates.data, affiliates.data) : [];
  const province = provinces.find((p) => p.slug === slug);

  useDocumentMeta(
    province ? paroProvinceTitle(province.name, province.figures) : "Paro por provincia",
    province ? paroProvinceDescription(province.name, province.figures, province.rate) : undefined,
  );

  if (registered.data && province) {
    return <Sheet province={province} provinces={provinces} data={registered.data} rates={rates.data} affiliates={affiliates.data} />;
  }
  if (registered.data) {
    return (
      <EmptyState title="No encontramos esa provincia">
        Busca la tuya en la{" "}
        <Link to={`${PARO_PATH}#provincias`} className="text-accent underline underline-offset-2">
          lista de provincias
        </Link>
        .
      </EmptyState>
    );
  }
  if (registered.isError) return <ErrorState message={registered.error.message} onRetry={() => registered.refetch()} />;
  return <Spinner label="Cargando el paro…" />;
}

interface SheetProps {
  province: UnemploymentProvince;
  provinces: UnemploymentProvince[];
  data: RegisteredUnemployment;
  rates: UnemploymentMap | undefined;
  affiliates: Affiliates | undefined;
}

function Sheet({ province: p, provinces, data, rates, affiliates }: SheetProps) {
  return (
    <div>
      {/* The same path as the BreadcrumbList of the page (see seo.ts). */}
      <nav aria-label="Migas de pan" className="font-semibold">
        <Link to={PARO_PATH} className="text-accent underline underline-offset-3">
          Todas las provincias
        </Link>
      </nav>
      <div className="mt-4">
        <PageHeader title={`El paro en ${p.name}`} description={registeredSentence(p.figures, p.name)} />
      </div>

      <ParoFigures figures={p.figures} rate={p.rate} rates={rates} affiliates={p.affiliates} />

      <ParoEvolution data={data} code={p.code} place={p.name} />

      {affiliates && p.affiliates && <AffiliatesEvolution data={affiliates} code={p.code} place={p.name} />}

      <HowItsCounted />

      <ProvinceLinks name={p.name} current="paro" />

      <section className="mt-12">
        <h2 className="mb-4 text-2xl text-foreground">Otras provincias</h2>
        <p className="-mt-2 mb-4 text-[15px] text-muted">Con el cambio del paro registrado en un año.</p>
        <ParoProvinceList provinces={provinces} current={p.code} />
      </section>

      <ParoSource data={data} rates={rates} affiliates={affiliates} />
    </div>
  );
}
