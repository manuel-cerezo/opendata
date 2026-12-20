import { Fragment, Suspense } from "react";
import { lazyChart } from "@/lib/lazyChart";
import { Link, useParams } from "react-router-dom";
import { LocationMap } from "@/components/embalses/LocationMap";
import { ReservoirTable } from "@/components/embalses/ReservoirTable";
import { Source } from "@/components/embalses/Source";
import { ReservoirOutline } from "@/components/embalses/ReservoirOutline";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import type { MissingReservoir, Reservoir, ReservoirSnapshot } from "@/lib/api/embalses";
import { basinPath, fillPercent, formatChange, formatVolume, nearestReservoirs, ofBasin, selectReservoirs } from "@/lib/embalses";
import { formatDate } from "@/lib/format";
import { pantanoNames, reservoirDescription, reservoirLabel, reservoirSubject, reservoirTitle } from "@/lib/embalsesSeo";
import { provincePath } from "@/lib/provincias";
import { conjunction, displayName, reservoirProvinces } from "@/lib/reservoirNames";
import { useReservoirHistory, useReservoirs } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const HistoryChart = lazyChart(() => import("@/components/embalses/HistoryChart"));

export default function EmbalsePage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, isError, error, refetch } = useReservoirs();
  const reservoir = data?.reservoirs.find((r) => r.slug === slug);
  const missing = data?.missingReservoirs?.find((r) => r.slug === slug);

  useDocumentMeta(
    missing
      ? `${reservoirLabel(missing)}: sin dato esta semana`
      : reservoir
        ? reservoirTitle(reservoir)
        : "Embalse",
    missing && data
      ? `${reservoirSubject(missing)} no tiene lectura en los datos del Ministerio del ${formatDate(data.date)}. No significa que esté vacío.`
      : data && reservoir
        ? reservoirDescription(reservoir, data.date)
        : undefined,
  );

  if (data && reservoir) return <Sheet reservoir={reservoir} snapshot={data} />;
  if (data && missing) return <MissingSheet reservoir={missing} date={data.date} />;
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

  // The largest of its basin, itself out: a small way from one reservoir to the rest of its basin.
  const basinMates = selectReservoirs(
    snapshot.reservoirs.filter((other) => other.basin === r.basin && other.id !== r.id),
    { sort: "capacity" },
  ).slice(0, 5);

  const pantano = pantanoNames(r);
  const provinces = reservoirProvinces(r.slug);

  return (
    <div>
      <Breadcrumbs basin={r.basin} />

      <h1 className="mt-4 text-4xl leading-[1.05] text-foreground md:text-5xl">
        {reservoirSubject(r)} está al {Math.round(fillPercent(r))}&nbsp;%
      </h1>
      {/* What Google shows when someone searches «nivel pantano X» or «X hoy»: the figure, its date, other names and where it is. */}
      <p className="mt-3 max-w-2xl text-lg text-foreground">
        Guarda {formatVolume(r.water)} de los {formatVolume(r.capacity)}&nbsp;hm³ que caben, según el boletín hidrológico
        del {formatDate(snapshot.date)}.
        {pantano && <> También se le llama {pantano}.</>}
        {provinces.length > 0 && <> <ProvinceLinks provinces={provinces} />.</>}
      </p>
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
              <dd className="mb-1 whitespace-nowrap font-heading text-3xl font-medium leading-none text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </div>

      <section className="mt-12">
        <h2 className="text-2xl text-foreground">Su historia</h2>
        <p className="mb-4 mt-1 text-muted">
          Agua embalsada cada semana, en hm³. Mueve la barra inferior para ver más años.
        </p>
        <History reservoir={r} />
      </section>

      <section className="mt-12">
        <h2 className="mb-4 text-2xl text-foreground">Dónde está</h2>
        <LocationMap reservoir={r} reservoirs={snapshot.reservoirs} />
      </section>

      <section className="mt-12">
        <h2 className="mb-2 text-2xl text-foreground">Embalses cercanos</h2>
        <ReservoirTable reservoirs={nearestReservoirs(r, snapshot.reservoirs, 6)} showBasin />
      </section>

      {basinMates.length > 0 && (
        <section className="mt-12">
          <h2 className="mb-4 text-2xl text-foreground">Otros embalses {ofBasin(r.basin)}</h2>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {basinMates.map((mate) => (
              <li key={mate.id}>
                <Link
                  to={`/embalses/${mate.slug}`}
                  className="font-medium text-foreground underline-offset-2 hover:text-accent hover:underline"
                >
                  {displayName(mate.slug, mate.name)}
                </Link>{" "}
                <span className="text-sm tabular-nums text-muted">al {Math.round(fillPercent(mate))} %</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Source date={snapshot.date} />
    </div>
  );
}

function MissingSheet({ reservoir: r, date }: { reservoir: MissingReservoir; date: string }) {
  return (
    <div>
      <Breadcrumbs basin={r.basin} />
      <h1 className="mt-4 text-4xl leading-[1.05] text-foreground md:text-5xl">{reservoirSubject(r)}: sin dato esta semana</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        No aparece una lectura de este embalse en los datos del Ministerio del {formatDate(date)}.
        No significa que esté vacío. Su última lectura publicada en esta web es del {formatDate(r.lastReported)}.
      </p>
      <p className="mt-4 text-muted">
        Cuenca: <Link to={basinPath(r.basin)} className="text-accent underline underline-offset-2">{r.basin}</Link>.
        {" "}Capacidad conocida: {formatVolume(r.capacity)} hm³.
      </p>
      <section className="mt-10">
        <h2 className="text-2xl text-foreground">Su historia</h2>
        <p className="mb-4 mt-1 text-muted">Lecturas anteriores, en hm³. El histórico no sustituye el dato de esta semana.</p>
        <History reservoir={r} />
      </section>
      <Source date={date} />
    </div>
  );
}

/** «Está en la provincia de Cádiz», «Está entre las provincias de Huesca y Zaragoza», each to its page. */
function ProvinceLinks({ provinces }: { provinces: string[] }) {
  const link = (name: string) => (
    <Link key={name} to={provincePath(name)} className="text-accent underline underline-offset-2">
      {name}
    </Link>
  );
  if (provinces.length === 1) return <>Está en la provincia de {link(provinces[0])}</>;
  return (
    <>
      Está entre las provincias de{" "}
      {provinces.map((name, i) => (
        <Fragment key={name}>
          {i > 0 && (i === provinces.length - 1 ? ` ${conjunction(name)} ` : ", ")}
          {link(name)}
        </Fragment>
      ))}
    </>
  );
}

/** The same path as the BreadcrumbList of the page (see seo.ts): all the reservoirs, then its basin. */
function Breadcrumbs({ basin }: { basin: string }) {
  return (
    <nav aria-label="Migas de pan" className="font-semibold">
      <Link to="/embalses" className="text-accent underline underline-offset-3">
        Todos los embalses
      </Link>
      <span aria-hidden className="mx-2 text-muted">›</span>
      <Link to={basinPath(basin)} className="text-accent underline underline-offset-3">
        {basin}
      </Link>
    </nav>
  );
}

function History({ reservoir }: { reservoir: Pick<Reservoir, "id" | "name"> }) {
  const { data, isError, error, refetch } = useReservoirHistory(reservoir.id);
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  if (!data) return <Spinner label="Cargando el histórico…" />;
  return (
    <Suspense fallback={<Spinner />}>
      <HistoryChart name={reservoir.name} points={data} />
    </Suspense>
  );
}
