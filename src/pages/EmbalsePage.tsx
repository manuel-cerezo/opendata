import { lazy, Suspense } from "react";
import { Link, useParams } from "react-router-dom";
import { LocationMap } from "@/components/embalses/LocationMap";
import { ReservoirTable } from "@/components/embalses/ReservoirTable";
import { Source } from "@/components/embalses/Source";
import { ReservoirOutline } from "@/components/embalses/ReservoirOutline";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import type { Reservoir, ReservoirSnapshot } from "@/lib/api/embalses";
import { basinPath, fillPercent, formatChange, formatVolume, nearestReservoirs } from "@/lib/embalses";
import { formatDate } from "@/lib/format";
import { useReservoirHistory, useReservoirs } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const HistoryChart = lazy(() => import("@/components/embalses/HistoryChart"));

export default function EmbalsePage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, isError, error, refetch } = useReservoirs();
  const reservoir = data?.reservoirs.find((r) => r.slug === slug);

  useDocumentMeta(
    reservoir ? `Embalse de ${reservoir.name}: está al ${Math.round(fillPercent(reservoir))} %` : "Embalse",
    data &&
      reservoir &&
      `El ${formatDate(data.date)}, el embalse de ${reservoir.name} guardaba ${formatVolume(reservoir.water)} de los ${formatVolume(reservoir.capacity)} hm³ que caben. Mira su nivel, su historia desde 1988 y los embalses cercanos.`,
  );

  if (data && reservoir) return <Sheet reservoir={reservoir} snapshot={data} />;
  if (data) {
    return (
      <EmptyState title="No conocemos ese embalse">
        Búscalo en la{" "}
        <Link to="/embalses" className="text-accent underline underline-offset-2">
          lista de embalses
        </Link>
        .
      </EmptyState>
    );
  }
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando embalse…" />;
}

interface SheetProps {
  reservoir: Reservoir;
  snapshot: ReservoirSnapshot;
}

function Sheet({ reservoir: r, snapshot }: SheetProps) {
  const figures: [value: string, label: string][] = [
    [formatVolume(r.water), "hm³ ahora"],
    [formatVolume(r.capacity), "hm³ si estuviera lleno"],
  ];
  if (r.energyCapacity !== undefined) {
    figures.push(
      [formatVolume(r.energy!), "GWh que daría su central ahora"],
      [formatVolume(r.energyCapacity), "GWh si estuviera lleno"],
    );
  }
  if (r.weekChange !== null) figures.push([formatChange(r.weekChange), "en una semana"]);
  if (r.yearAgo !== null) figures.push([formatChange(r.water - r.yearAgo), "en un año"]);
  if (r.fiveYearMean !== null) {
    figures.push([formatChange(r.water - r.fiveYearMean), "respecto a la media de cinco años"]);
  }
  if (r.tenYearMean !== null) {
    figures.push([formatChange(r.water - r.tenYearMean), "respecto a la media de diez años"]);
  }

  return (
    <div>
      <Link to="/embalses" className="font-semibold text-accent underline underline-offset-3">
        Todos los embalses
      </Link>

      <h1 className="mt-4 text-4xl leading-[1.05] text-fg md:text-5xl">
        El embalse de {r.name} está al {Math.round(fillPercent(r))}&nbsp;%
      </h1>
      <p className="mt-2 text-[17px] text-muted">
        Cuenca:{" "}
        <Link
          to={basinPath(r.basin)}
          className="font-heading text-lg font-medium italic text-water-line underline decoration-1 underline-offset-3"
        >
          {r.basin}
        </Link>
        <span className="block sm:inline">
          <span className="hidden sm:inline"> · </span>
          {r.use === "hydro" ? "Hidroeléctrico: produce electricidad" : "De consumo: para regar, beber y la industria"}
        </span>
      </p>

      <div className="mt-8 grid items-center gap-x-12 gap-y-8 sm:grid-cols-[16rem_1fr]">
        <ReservoirOutline reservoir={r} />
        <dl className="grid grid-cols-2 gap-x-8 gap-y-6">
          {figures.map(([value, label]) => (
            <div key={label} className="flex flex-col-reverse justify-end">
              <dt className="text-sm text-muted">{label}</dt>
              <dd className="mb-1 whitespace-nowrap font-heading text-3xl font-medium leading-none text-fg">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="mt-12">
        <h2 className="text-2xl text-fg">Su historia</h2>
        <p className="mb-4 mt-1 text-muted">
          Agua embalsada cada semana, en hm³. Mueve la barra inferior para ver más años.
        </p>
        <History reservoir={r} />
      </section>

      <section className="mt-12">
        <h2 className="mb-4 text-2xl text-fg">Dónde está</h2>
        <LocationMap reservoir={r} reservoirs={snapshot.reservoirs} />
      </section>

      <section className="mt-12">
        <h2 className="mb-2 text-2xl text-fg">Embalses cercanos</h2>
        <ReservoirTable reservoirs={nearestReservoirs(r, snapshot.reservoirs, 6)} showBasin />
      </section>

      <Source date={snapshot.date} />
    </div>
  );
}

function History({ reservoir }: { reservoir: Reservoir }) {
  const { data, isError, error, refetch } = useReservoirHistory(reservoir.id);
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  if (!data) return <Spinner label="Cargando el histórico…" />;
  return (
    <Suspense fallback={<Spinner />}>
      <HistoryChart name={reservoir.name} points={data} />
    </Suspense>
  );
}
