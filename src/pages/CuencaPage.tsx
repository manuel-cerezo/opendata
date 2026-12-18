import { Link, useParams, useSearchParams } from "react-router-dom";
import { MissingReadings } from "@/components/embalses/MissingReadings";
import type { MissingReservoir } from "@/lib/api/embalses";
import { IslandSheet } from "@/components/embalses/IslandSheet";
import { RainSinceOctober } from "@/components/embalses/RainSinceOctober";
import { ReservoirTable } from "@/components/embalses/ReservoirTable";
import { Source } from "@/components/embalses/Source";
import { UseSplit } from "@/components/embalses/UseSplit";
import { WaterHistory } from "@/components/embalses/WaterHistory";
import { WaterScarcity } from "@/components/embalses/WaterScarcity";
import { WeekTemperature } from "@/components/WeekTemperature";
import { WeekMovers } from "@/components/embalses/WeekMovers";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import {
  SORTS,
  basinChanges,
  basinPath,
  comparisonText,
  fillPercent,
  formatVolume,
  groupByBasin,
  isSort,
  ofBasin,
  selectReservoirs,
  type Basin,
} from "@/lib/embalses";
import { track } from "@/lib/analytics";
import { basinDescription, basinTitle } from "@/lib/embalsesSeo";
import { islandBySlug } from "@/lib/islands";
import { useReservoirs } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function CuencaPage() {
  const { slug } = useParams<{ slug: string }>();
  // The islands, Ceuta and Melilla are basins too, but outside the weekly bulletin.
  const zone = islandBySlug(slug);
  return zone ? <IslandSheet key={zone.code} zone={zone} /> : <BasinPage slug={slug} />;
}

function BasinPage({ slug }: { slug: string | undefined }) {
  const { data, isError, error, refetch } = useReservoirs();
  const basin = data && groupByBasin(data.reservoirs).find((b) => b.slug === slug);
  const missing = data?.missingReservoirs?.filter((r) => basinPath(r.basin) === `/embalses/cuenca/${slug}`) ?? [];

  useDocumentMeta(
    basin ? basinTitle(basin.name, basin) : missing.length ? `${missing[0].basin}: sin dato esta semana` : "Cuenca",
    basin
      ? basinDescription({ ...basin, ...basinChanges(basin), date: data!.date })
      : missing.length
        ? "No hay lecturas de esta cuenca en el boletín de esta semana."
        : undefined,
  );

  if (data && basin) return <Sheet basin={basin} date={data.date} missing={missing} />;
  if (data && missing.length) {
    return (
      <div>
        <PageHeader title={`${missing[0].basin}: sin dato esta semana`} />
        <MissingReadings reservoirs={missing} date={data.date} />
        <Source date={data.date} />
      </div>
    );
  }
  if (data) {
    return (
      <EmptyState title="No conocemos esa cuenca">
        Búscala en la{" "}
        <Link to="/embalses" className="text-accent underline underline-offset-2">
          lista de cuencas
        </Link>
        .
      </EmptyState>
    );
  }
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando embalses…" />;
}

const title = (basin: Basin) =>
  `Los embalses ${ofBasin(basin.name)} están al ${Math.round(fillPercent(basin))} %`;

function summary(basin: Basin): string {
  const volumes = `Sus embalses guardan ${formatVolume(basin.water)} de los ${formatVolume(basin.capacity)} hm³ que caben.`;
  return volumes + comparisonText(basinChanges(basin));
}

function Sheet({ basin, date, missing }: { basin: Basin; date: string; missing: MissingReservoir[] }) {
  const [params, setParams] = useSearchParams();
  const sortParam = params.get("orden");
  const sort = isSort(sortParam) ? sortParam : "capacity";
  const count = basin.reservoirs.length;
  const uses = new Set(basin.reservoirs.map((r) => r.use));

  return (
    <div>
      <Link to="/embalses" className="font-semibold text-accent underline underline-offset-3">
        Todas las cuencas
      </Link>
      <div className="mt-4">
        <PageHeader
          title={title(basin)}
          description={summary(basin)}
        />
      </div>

      <MissingReadings reservoirs={missing} date={date} />
      <WaterHistory basin={basin.name} where={`en la cuenca ${ofBasin(basin.name)}`} />

      <RainSinceOctober basin={basin.name} />

      <WeekTemperature basin={basin.name} />

      <WaterScarcity basin={basin.name} />

      {count > 3 && (
        <section className="mt-10">
          <h2 className="mb-4 text-2xl text-fg">Esta semana</h2>
          <WeekMovers reservoirs={basin.reservoirs} count={3} />
        </section>
      )}

      {uses.size > 1 && (
        <section className="mt-10">
          <h2 className="text-2xl text-fg">Para qué sirven</h2>
          <p className="mb-4 mt-1 text-muted">
            Unos guardan agua para regar, beber y la industria. Otros, para producir electricidad.
          </p>
          <UseSplit reservoirs={basin.reservoirs} />
        </section>
      )}

      <div className="mb-4 mt-10 flex items-center justify-between gap-4">
        <h2 className="text-2xl text-fg">{count === 1 ? "Su embalse" : `Sus ${count} embalses`}</h2>
        {count > 1 && (
          <select
            value={sort}
            onChange={(e) => {
              track("basin_sorted", { order: e.target.value });
              setParams({ orden: e.target.value }, { replace: true, preventScrollReset: true });
            }}
            aria-label="Orden"
            className="h-11 border border-fg bg-surface px-3 text-fg"
          >
            {Object.entries(SORTS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        )}
      </div>
      <ReservoirTable reservoirs={selectReservoirs(basin.reservoirs, { sort })} />

      <Source date={date} />
    </div>
  );
}
