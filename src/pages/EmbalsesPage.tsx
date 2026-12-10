import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FillBar } from "@/components/embalses/FillBar";
import { Source } from "@/components/embalses/Source";
import { WaterProfile } from "@/components/embalses/WaterProfile";
import { PageHeader } from "@/components/ui/PageHeader";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import type { Reservoir, ReservoirSnapshot } from "@/lib/api/embalses";
import {
  SORTS,
  compareText,
  fillPercent,
  formatChange,
  formatVolume,
  groupByBasin,
  isSort,
  selectReservoirs,
} from "@/lib/embalses";
import { formatDate } from "@/lib/format";
import { useReservoirs } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const PAGE_SIZE = 25;

const FIELD =
  "h-10 rounded-lg border border-border bg-surface px-3 text-sm text-fg outline-none focus-visible:border-accent focus-visible:ring-2 focus-visible:ring-accent/30";

export default function EmbalsesPage() {
  useDocumentMeta(
    "Embalses",
    "Cuánta agua hay en los embalses de España: nivel de cada embalse y cuenca, actualizado cada semana con datos del Ministerio.",
  );
  const { data, isError, error, refetch } = useReservoirs();

  if (data) return <Overview snapshot={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando embalses…" />;
}

function summary({ date, totals }: ReservoirSnapshot): string {
  const { water, weekChange, yearAgo, tenYearMean } = totals;
  const parts = [
    weekChange !== null && `${compareText(weekChange)} la semana anterior`,
    yearAgo !== null && `${compareText(water - yearAgo)} hace un año`,
    tenYearMean !== null && `${compareText(water - tenYearMean)} la media de los últimos diez años`,
  ].filter((part) => part !== false);
  const comparison = parts.length > 0 ? ` Son ${new Intl.ListFormat("es-ES").format(parts)}.` : "";
  return `El ${formatDate(date)} guardaban ${formatVolume(water)} hm³ de agua.${comparison}`;
}

function Overview({ snapshot }: { snapshot: ReservoirSnapshot }) {
  const { totals, reservoirs, date } = snapshot;
  const [params, setParams] = useSearchParams();
  const listRef = useRef<HTMLElement>(null);
  const basins = groupByBasin(reservoirs);

  const requested = params.get("cuenca") ?? "";
  const basin = basins.some((b) => b.name === requested) ? requested : "";
  const sortParam = params.get("orden");
  const sort = isSort(sortParam) ? sortParam : "capacity";
  const text = params.get("buscar") ?? "";

  function setParam(key: string, value: string) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
  }

  function showBasin(name: string) {
    setParam("cuenca", name);
    listRef.current?.scrollIntoView();
  }

  return (
    <div>
      <PageHeader
        title={`Los embalses están al ${Math.round(fillPercent(totals))} % de su capacidad`}
        description={summary(snapshot)}
      />

      <WaterProfile reservoirs={reservoirs} />
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
        Cada franja es un embalse: cuanto más ancha, más agua cabe; cuanto más azul, más lleno está.
        Toca una para ver su ficha.
      </p>

      <section className="mt-12">
        <h2 className="text-2xl text-fg">Cuencas</h2>
        <div className="mt-4 grid gap-x-10 md:grid-cols-2">
          {basins.map((b) => (
            <button
              key={b.name}
              onClick={() => showBasin(b.name)}
              className="group grid cursor-pointer grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 border-t border-border py-3 text-left text-sm"
            >
              <span className="font-medium text-fg group-hover:text-accent">{b.name}</span>
              <span className="tabular-nums text-muted">
                {formatVolume(b.water)} de {formatVolume(b.capacity)} hm³
                <span className="ml-3 inline-block w-11 text-right font-semibold text-fg">
                  {Math.round(fillPercent(b))} %
                </span>
              </span>
              <span className="col-span-2">
                <FillBar percent={fillPercent(b)} />
              </span>
            </button>
          ))}
        </div>
      </section>

      <section ref={listRef} className="mt-12 scroll-mt-6">
        <h2 className="text-2xl text-fg">Embalses</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <input
            type="search"
            value={text}
            onChange={(e) => setParam("buscar", e.target.value)}
            placeholder="Busca un embalse"
            aria-label="Busca un embalse"
            className={`${FIELD} min-w-48 flex-1`}
          />
          <select
            value={basin}
            onChange={(e) => setParam("cuenca", e.target.value)}
            aria-label="Cuenca"
            className={`${FIELD} max-w-full`}
          >
            <option value="">Todas las cuencas</option>
            {basins.map((b) => (
              <option key={b.name}>{b.name}</option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setParam("orden", e.target.value)}
            aria-label="Orden"
            className={FIELD}
          >
            {Object.entries(SORTS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <ReservoirList
          key={`${text}|${basin}|${sort}`}
          reservoirs={selectReservoirs(reservoirs, { text, basin, sort })}
        />
      </section>

      <Source date={date} />
    </div>
  );
}

function ReservoirList({ reservoirs }: { reservoirs: Reservoir[] }) {
  const [limit, setLimit] = useState(PAGE_SIZE);

  if (reservoirs.length === 0) {
    return (
      <div className="mt-4">
        <EmptyState title="Ningún embalse coincide">
          Prueba con otro nombre o elige todas las cuencas.
        </EmptyState>
      </div>
    );
  }

  return (
    <>
      <table className="mt-4 w-full text-sm">
        <thead className="text-left text-xs text-muted">
          <tr>
            <th className="py-2 pr-3 font-medium">Embalse</th>
            <th className="w-28 py-2 pr-3 font-medium sm:w-44">Lleno</th>
            <th className="py-2 text-right font-medium">Agua (hm³)</th>
            <th className="hidden py-2 pl-3 text-right font-medium sm:table-cell">Esta semana</th>
          </tr>
        </thead>
        <tbody>
          {reservoirs.slice(0, limit).map((r) => (
            <tr key={r.id} className="border-t border-border">
              <td className="py-2.5 pr-3">
                <Link
                  to={`/embalses/${r.slug}`}
                  className="font-medium text-fg underline-offset-2 hover:text-accent hover:underline"
                >
                  {r.name}
                </Link>
                <span className="block text-xs text-muted">{r.basin}</span>
              </td>
              <td className="py-2.5 pr-3">
                <span className="flex items-center gap-2.5">
                  <span className="w-11 shrink-0 text-right font-semibold tabular-nums text-fg">
                    {Math.round(fillPercent(r))} %
                  </span>
                  <FillBar percent={fillPercent(r)} />
                </span>
              </td>
              <td className="py-2.5 text-right tabular-nums text-muted">
                <span className="text-fg">{formatVolume(r.water)}</span> de {formatVolume(r.capacity)}
              </td>
              <td className="hidden py-2.5 pl-3 text-right tabular-nums text-muted sm:table-cell">
                {r.weekChange === null ? "Sin dato" : formatChange(r.weekChange)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {limit < reservoirs.length && (
        <button
          onClick={() => setLimit(reservoirs.length)}
          className="mt-4 cursor-pointer rounded-lg border border-border bg-surface px-4 py-2 text-sm font-medium text-fg transition-colors hover:border-accent hover:text-accent"
        >
          Mostrar los {reservoirs.length}
        </button>
      )}
    </>
  );
}
