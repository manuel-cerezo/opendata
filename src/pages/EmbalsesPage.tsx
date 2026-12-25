import { Link, Navigate, useSearchParams } from "react-router-dom";
import { FeedLink } from "@/components/embalses/FeedLink";
import { MissingReadings } from "@/components/embalses/MissingReadings";
import { FillBar } from "@/components/embalses/FillBar";
import { ProvinceList } from "@/components/embalses/ProvinceList";
import { Groundwater } from "@/components/embalses/Groundwater";
import { HydroPower } from "@/components/embalses/HydroPower";
import { RainSinceOctober } from "@/components/embalses/RainSinceOctober";
import { ReservoirTable } from "@/components/embalses/ReservoirTable";
import { Source } from "@/components/embalses/Source";
import { UseSplit } from "@/components/embalses/UseSplit";
import { WaterHistory } from "@/components/embalses/WaterHistory";
import { WaterScarcity } from "@/components/embalses/WaterScarcity";
import { WeekMovers } from "@/components/embalses/WeekMovers";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import type { ReservoirSnapshot } from "@/lib/api/embalses";
import {
  basinPath,
  comparisonText,
  fillPercent,
  formatVolume,
  groupByBasin,
  normalize,
  selectReservoirs,
  type Basin,
} from "@/lib/embalses";
import { formatDate } from "@/lib/format";
import { FIRES_PATH } from "@/lib/incendios";
import { spainDescription, spainTitle } from "@/lib/embalsesSeo";
import type { CityReservoirs } from "@/lib/api/ceutaMelilla";
import { cityPercent, cityReservoirs } from "@/lib/ceutaMelilla";
import type { GranCanariaDams } from "@/lib/api/presasGranCanaria";
import { damsPercent } from "@/lib/granCanaria";
import { ISLAND_GROUPS, ISLAND_ZONES, islandPath, type IslandZone } from "@/lib/islands";
import { groupByProvince } from "@/lib/provincias";
import { useCityReservoirs, useGranCanariaDams, useReservoirs } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";
import { useTrackSearch } from "@/lib/useTrackSearch";

export default function EmbalsesPage() {
  const [params] = useSearchParams();
  const { data, isError, error, refetch } = useReservoirs();
  useDocumentMeta(
    data ? spainTitle(data.totals) : "Embalses de España",
    data ? spainDescription(data) : undefined,
  );

  // Basins used to be a filter of this page.
  const basin = params.get("cuenca");
  if (basin) return <Navigate to={basinPath(basin)} replace />;

  if (data) return <Overview snapshot={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando embalses…" />;
}

function summary({ date, totals }: ReservoirSnapshot): string {
  const { water, weekChange, yearAgo, fiveYearMean, tenYearMean } = totals;
  const changes = comparisonText({
    week: weekChange,
    year: yearAgo === null ? null : water - yearAgo,
    fiveYears: fiveYearMean === null ? null : water - fiveYearMean,
    tenYears: tenYearMean === null ? null : water - tenYearMean,
  });
  return `El ${formatDate(date)} guardaban ${formatVolume(water)} hm³ de agua.${changes}`;
}

function Overview({ snapshot }: { snapshot: ReservoirSnapshot }) {
  const { totals, reservoirs, date, history } = snapshot;
  const [params, setParams] = useSearchParams();
  const basins = groupByBasin(reservoirs);
  const text = params.get("buscar") ?? "";

  return (
    <div>
      <div className="flex flex-col items-start gap-x-8 sm:flex-row sm:justify-between">
        <PageHeader
          title={`Los embalses de España están al ${Math.round(fillPercent(totals))} %`}
          description={summary(snapshot)}
        />
        <TeletextLink />
      </div>

      <MissingReadings reservoirs={snapshot.missingReservoirs} date={date} />
      <WaterHistory where="en España" fallback={history} />

      <RainSinceOctober />

      <section className="mt-10">
        <h2 className="mb-4 text-2xl text-foreground">Esta semana</h2>
        <WeekMovers reservoirs={reservoirs} showBasin />
      </section>

      <section className="mt-10">
        <h2 className="text-2xl text-foreground">Para qué sirven</h2>
        <p className="mb-4 mt-1 text-muted">
          Unos guardan agua para regar, beber y la industria. Otros, para producir electricidad.
        </p>
        <UseSplit reservoirs={reservoirs} />
      </section>

      <HydroPower reservoirs={reservoirs} />

      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
          <h2 className="text-2xl text-foreground">Por cuencas</h2>
          <input
            type="search"
            value={text}
            onChange={(e) =>
              setParams(e.target.value ? { buscar: e.target.value } : {}, { replace: true, preventScrollReset: true })
            }
            placeholder="Busca un embalse o una cuenca"
            aria-label="Busca un embalse o una cuenca"
            className="sv-input sm:w-80"
          />
        </div>
        {text.trim() ? <Results snapshot={snapshot} basins={basins} text={text} /> : <BasinList basins={basins} />}
      </section>

      <section id="provincias" className="mt-10 scroll-mt-4">
        <h2 className="text-2xl text-foreground">Por provincias</h2>
        <p className="mb-4 mt-1 max-w-2xl text-muted">
          Los embalses que están entre dos provincias cuentan en las dos, así que estas cifras no suman lo mismo que
          las cuencas.
        </p>
        <ProvinceList provinces={groupByProvince(reservoirs)} />
      </section>

      <WaterScarcity />

      <Groundwater />

      <IslandList />

      <p className="mt-10 text-[15px] text-muted">
        Cuántas hectáreas han ardido este año en España, frente a otros años, en{" "}
        <Link to={FIRES_PATH} className="sv-link font-semibold text-accent">
          Superficie quemada por incendios
        </Link>
        .
      </p>

      <Source date={date} />
      <FeedLink />
    </div>
  );
}

function Results({ snapshot, basins, text }: { snapshot: ReservoirSnapshot; basins: Basin[]; text: string }) {
  const foundBasins = basins.filter((b) => normalize(b.name).includes(normalize(text)));
  const found = selectReservoirs(snapshot.reservoirs, { text });
  const missing = snapshot.missingReservoirs?.filter((r) => normalize(`${r.name} ${r.basin}`).includes(normalize(text))) ?? [];
  useTrackSearch("reservoir_searched", text, foundBasins.length + found.length + missing.length);

  if (foundBasins.length === 0 && found.length === 0 && missing.length === 0) {
    return <EmptyState title="No hay ningún embalse ni cuenca con ese nombre">Prueba a escribir solo una parte.</EmptyState>;
  }
  return (
    <>
      {foundBasins.length > 0 && <BasinList basins={foundBasins} />}
      <MissingReadings reservoirs={missing} date={snapshot.date} />
      {found.length > 0 && (
        <div className={foundBasins.length > 0 ? "mt-8" : undefined}>
          <ReservoirTable reservoirs={found} showBasin />
        </div>
      )}
    </>
  );
}

function BasinList({ basins }: { basins: Basin[] }) {
  return (
    <ul className="border-t border-foreground">
      {basins.map((b) => (
        <li key={b.slug}>
          <Link
            to={basinPath(b.name)}
            className="grid w-full grid-cols-[1fr_4.5rem_3rem] items-center gap-x-4 border-b border-border py-2 hover:bg-land sm:grid-cols-[1fr_9rem_3rem_10.5rem]"
          >
            <span className="text-lg font-medium leading-tight text-water-line">{b.name}</span>
            <FillBar percent={fillPercent(b)} />
            <span className="text-right font-semibold tabular-nums">{Math.round(fillPercent(b))} %</span>
            <span className="hidden text-right text-sm tabular-nums text-muted sm:block">
              {formatVolume(b.water)} de {formatVolume(b.capacity)} hm³
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Apart from the totals: the weekly bulletin doesn't cover them. */
function IslandList() {
  const { data: cities } = useCityReservoirs();
  const { data: granCanaria } = useGranCanariaDams();
  return (
    <section className="mt-10">
      <h2 className="text-2xl text-foreground">Islas y ciudades autónomas</h2>
      <p className="mb-4 mt-1 max-w-2xl text-muted">
        No salen en el boletín semanal, que solo cubre la península, ni cuentan en las cifras de arriba. Cada una
        tiene su página con de dónde sale su agua y quién publica sus reservas.
      </p>
      <ul className="grid border-t border-foreground sm:grid-cols-2 sm:gap-x-8">
        {ISLAND_ZONES.map((zone) => (
          <li key={zone.code}>
            <Link
              to={islandPath(zone)}
              className="flex items-baseline justify-between gap-4 border-b border-border py-2 hover:bg-land"
            >
              <span className="text-lg font-medium leading-tight text-water-line">{zone.name}</span>
              <span className="text-sm text-muted">
                <IslandFill zone={zone} cities={cities} granCanaria={granCanaria} />
                {ISLAND_GROUPS[zone.group]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

interface IslandFillProps {
  zone: IslandZone;
  cities: CityReservoirs | undefined;
  granCanaria: GranCanariaDams | undefined;
}

/**
 * «Embalses al 47 % · », for Ceuta and Melilla, read every day (see CityReservoirs);
 * «Presas al 58 % · », for Gran Canaria, at the end of each month (see GranCanariaDams).
 */
function IslandFill({ zone, cities, granCanaria }: IslandFillProps) {
  const city = cityPercent(cityReservoirs(cities, zone));
  const dams = damsPercent(granCanaria, zone);
  const [label, percent] = city !== null ? ["Embalses", city] : ["Presas", dams];
  return percent === null ? null : <span className="tabular-nums">{label} al {Math.round(percent)} % · </span>;
}

const STRIPES = ["bg-tt-red", "bg-tt-green", "bg-tt-yellow", "bg-tt-cyan"];

function TeletextLink() {
  return (
    <Link
      to="/embalses/teletexto"
      className="mb-8 flex shrink-0 items-center gap-2.5 rounded-sm bg-tt-black px-4 pb-2 pt-2.5 font-teletext text-[26px] leading-none text-tt-yellow transition-transform hover:scale-[1.04] active:scale-[0.97] sm:mt-1"
    >
      <span className="flex" aria-hidden="true">
        {STRIPES.map((color) => (
          <span key={color} className={`h-4 w-1.5 ${color}`} />
        ))}
      </span>
      Modo teletexto
    </Link>
  );
}
