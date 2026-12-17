import { Fragment } from "react";
import { Link, useParams } from "react-router-dom";
import { MissingReadings } from "@/components/embalses/MissingReadings";
import { ProvinceList } from "@/components/embalses/ProvinceList";
import { ReservoirTable } from "@/components/embalses/ReservoirTable";
import { Source } from "@/components/embalses/Source";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import type { ReservoirSnapshot } from "@/lib/api/embalses";
import { fuelProvincePath } from "@/lib/carburantes";
import { basinChanges, basinPath, comparisonText, fillPercent, formatVolume } from "@/lib/embalses";
import { provinceDescription, provinceTitle } from "@/lib/embalsesSeo";
import { formatDate } from "@/lib/format";
import { groupByProvince, otherProvinces, type Province } from "@/lib/provincias";
import { useReservoirs } from "@/lib/queries";
import { displayName, listText, reservoirProvinces } from "@/lib/reservoirNames";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function ProvinciaPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, isError, error, refetch } = useReservoirs();
  const provinces = data ? groupByProvince(data.reservoirs) : [];
  const province = provinces.find((p) => p.slug === slug);

  useDocumentMeta(
    province ? provinceTitle(province.name, province) : "Embalses por provincia",
    province && data
      ? provinceDescription({
          ...province,
          ...basinChanges(province),
          count: province.reservoirs.length,
          date: data.date,
        })
      : undefined,
  );

  if (data && province) return <Sheet province={province} provinces={provinces} snapshot={data} />;
  if (data) {
    return (
      <EmptyState title="No hay embalses del boletín en esa provincia">
        Busca la tuya en la{" "}
        <Link to="/embalses#provincias" className="text-accent underline underline-offset-2">
          lista de provincias
        </Link>
        .
      </EmptyState>
    );
  }
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando embalses…" />;
}

function summary(p: Province, date: string): string {
  const count = p.reservoirs.length;
  const subject = count === 1 ? "Su embalse guarda" : `Sus ${count} embalses guardan`;
  return (
    `${subject} ${formatVolume(p.water)} de los ${formatVolume(p.capacity)} hm³ que caben, según el boletín ` +
    `hidrológico del ${formatDate(date)}.${comparisonText(basinChanges(p))}`
  );
}

interface SheetProps {
  province: Province;
  provinces: Province[];
  snapshot: ReservoirSnapshot;
}

function Sheet({ province: p, provinces, snapshot }: SheetProps) {
  const count = p.reservoirs.length;
  const basins = [...new Set(p.reservoirs.map((r) => r.basin))];
  const shared = p.reservoirs.filter((r) => otherProvinces(r.slug, p.name).length > 0);
  const missing = snapshot.missingReservoirs?.filter((r) => reservoirProvinces(r.slug).includes(p.name));

  return (
    <div>
      {/* The same path as the BreadcrumbList of the page (see seo.ts). */}
      <nav aria-label="Migas de pan" className="font-semibold">
        <Link to="/embalses" className="text-accent underline underline-offset-3">
          Todos los embalses
        </Link>
      </nav>
      <div className="mt-4">
        <PageHeader
          title={`Los embalses de ${p.name} están al ${Math.round(fillPercent(p))} %`}
          description={summary(p, snapshot.date)}
        />
      </div>

      <p className="-mt-4 text-[17px] text-muted">
        {basins.length === 1 ? "Cuenca: " : "Cuencas: "}
        {basins.map((basin, i) => (
          <Fragment key={basin}>
            {i > 0 && " · "}
            <Link
              to={basinPath(basin)}
              className="font-heading text-lg font-medium italic text-water-line underline decoration-1 underline-offset-3"
            >
              {basin}
            </Link>
          </Fragment>
        ))}
      </p>

      <MissingReadings reservoirs={missing} date={snapshot.date} />

      <section className="mt-10">
        <h2 className="mb-2 text-2xl text-fg">{count === 1 ? "Su embalse" : `Sus ${count} embalses`}</h2>
        <ReservoirTable reservoirs={p.reservoirs} showBasin />
      </section>

      <aside className="mt-6 max-w-2xl border-l-2 border-muted pl-4 text-muted" aria-label="Cómo se cuenta">
        <h2 className="text-xl text-fg">Cómo se cuenta</h2>
        <p className="mt-1">
          El total suma los embalses del boletín que están, del todo o en parte, en la provincia.
          {shared.length > 0 && (
            <>
              {" "}
              {shared.length === 1 ? "Uno está" : `${shared.length} están`} también en otra provincia y{" "}
              {shared.length === 1 ? "cuenta entero" : "cuentan enteros"} en las dos:{" "}
              {listText(shared.map((r) => `${displayName(r.slug, r.name)} (con ${listText(otherProvinces(r.slug, p.name))})`))}.
            </>
          )}{" "}
          Además, las cuencas no siguen las fronteras de las provincias. Por eso las provincias no suman lo mismo que
          las cuencas ni que el total de España que da el Ministerio.
        </p>
      </aside>

      <p className="mt-6 max-w-2xl">
        Y en la provincia,{" "}
        <Link to={fuelProvincePath(p.name)} className="font-semibold text-accent underline underline-offset-3">
          el precio de la gasolina y el diésel hoy
        </Link>
        .
      </p>

      <section className="mt-12">
        <h2 className="mb-4 text-2xl text-fg">Otras provincias</h2>
        <ProvinceList provinces={provinces} current={p.name} />
      </section>

      <Source date={snapshot.date} />
    </div>
  );
}
