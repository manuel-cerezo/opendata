import { lazy, Suspense } from "react";
import { Link, useParams } from "react-router-dom";
import { DamGauge } from "@/components/embalses/DamGauge";
import { Source } from "@/components/embalses/Source";
import { Card, CardHeader } from "@/components/ui/Card";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import type { Reservoir } from "@/lib/api/embalses";
import { fillPercent, formatChange, formatVolume } from "@/lib/embalses";
import { formatDate } from "@/lib/format";
import { useReservoirHistory, useReservoirs } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const HistoryChart = lazy(() => import("@/components/embalses/HistoryChart"));

export default function EmbalsePage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, isError, error, refetch } = useReservoirs();
  const reservoir = data?.reservoirs.find((r) => r.slug === slug);

  useDocumentMeta(
    reservoir ? `Embalse ${reservoir.name}` : "Embalse",
    reservoir &&
      `${reservoir.name} está al ${Math.round(fillPercent(reservoir))} %: ${formatVolume(reservoir.water)} de ${formatVolume(reservoir.capacity)} hm³. Compáralo con hace un año y con su media.`,
  );

  if (data && reservoir) return <Sheet reservoir={reservoir} date={data.date} />;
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

function Sheet({ reservoir: r, date }: { reservoir: Reservoir; date: string }) {
  const rows: [string, string][] = [
    ["Agua", `${formatVolume(r.water)} de ${formatVolume(r.capacity)} hm³`],
  ];
  if (r.weekChange !== null) rows.push(["Esta semana", formatChange(r.weekChange)]);
  if (r.yearAgo !== null) rows.push(["Frente a hace un año", formatChange(r.water - r.yearAgo)]);
  if (r.tenYearMean !== null) {
    rows.push(["Frente a la media de 10 años", formatChange(r.water - r.tenYearMean)]);
  }

  return (
    <div>
      <Link to="/embalses" className="text-sm text-muted underline underline-offset-2 hover:text-accent">
        Todos los embalses
      </Link>

      <div className="mt-4 grid gap-8 md:grid-cols-2 md:gap-12">
        <div>
          <h1 className="text-4xl text-fg md:text-5xl">
            {r.name} está al {Math.round(fillPercent(r))}&nbsp;%
          </h1>
          <p className="mt-2 text-muted">Datos del {formatDate(date)}</p>
          <dl className="mt-6 text-sm">
            {rows.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-4 border-t border-border py-3">
                <dt className="text-muted">{label}</dt>
                <dd className="text-right font-semibold tabular-nums text-fg">{value}</dd>
              </div>
            ))}
            <div className="flex justify-between gap-4 border-t border-border py-3">
              <dt className="text-muted">Cuenca</dt>
              <dd className="text-right font-semibold text-fg">
                <Link
                  to={`/embalses?cuenca=${encodeURIComponent(r.basin)}`}
                  className="underline underline-offset-2 hover:text-accent"
                >
                  {r.basin}
                </Link>
              </dd>
            </div>
          </dl>
        </div>
        <DamGauge reservoir={r} />
      </div>

      <div className="mt-10">
        <History reservoir={r} />
      </div>

      <Source date={date} />
    </div>
  );
}

function History({ reservoir }: { reservoir: Reservoir }) {
  const { data, isError, error, refetch } = useReservoirHistory(reservoir.id);
  return (
    <Card>
      <CardHeader
        title="Evolución"
        subtitle="Agua embalsada cada semana, en hm³. Mueve la barra inferior para ver más años."
      />
      {data ? (
        <Suspense fallback={<Spinner />}>
          <HistoryChart name={reservoir.name} points={data} />
        </Suspense>
      ) : isError ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : (
        <Spinner label="Cargando el histórico…" />
      )}
    </Card>
  );
}
