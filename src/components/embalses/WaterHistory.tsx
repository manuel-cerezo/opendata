import { Suspense, useMemo } from "react";
import { lazyChart } from "@/lib/lazyChart";
import { ErrorState, Spinner } from "@/components/ui/States";
import type { ReservoirSnapshot } from "@/lib/api/embalses";
import { useReservoirArchive } from "@/lib/queries";
import { recordText, recordYear, weekRecord } from "@/lib/weekRecord";

const FillHistoryChart = lazyChart(() => import("@/components/embalses/FillHistoryChart"));
const YearsChart = lazyChart(() => import("@/components/embalses/YearsChart"));

interface WaterHistoryProps {
  /** Basin name, as in the archive; all of Spain when missing. */
  basin?: string;
  /** "en España", "en la cuenca del Tajo"… for the descriptions of the charts. */
  where: string;
  /** Last ten years of Spain, to show while the long archive loads. */
  fallback?: ReservoirSnapshot["history"];
}

/** How full since 1988, and each year on top of the others. */
export function WaterHistory({ basin, where, fallback }: WaterHistoryProps) {
  const { data, isError, error, refetch } = useReservoirArchive();
  const values = data && (basin ? data.basins[basin] : data.spain);
  const short = useMemo(() => fallback && toSeries(fallback), [fallback]);
  const series = data && values ? { dates: data.dates, values } : short;
  const failed = isError || (data && !values);
  const record = useMemo(() => (data && values ? weekRecord(data.dates, values) : null), [data, values]);
  const recordSentence = recordText(record);

  return (
    <>
      <section>
        <h2 className="text-2xl text-foreground">El agua desde 1988</h2>
        <p className="mb-4 mt-1 text-muted">
          {data && values
            ? "Cuánto estaban de llenos cada semana. Se ven los últimos diez años: mueve la barra inferior para llegar hasta 1988."
            : "Cuánto estaban de llenos cada semana."}
        </p>
        {series ? (
          <Suspense fallback={<div className="h-75" />}>
            <FillHistoryChart {...series} ariaLabel={`Porcentaje de agua embalsada ${where}, semana a semana`} />
          </Suspense>
        ) : failed ? (
          <ErrorState message={error?.message ?? "No hay histórico de esta cuenca."} onRetry={() => refetch()} />
        ) : (
          <Spinner label="Cargando el histórico…" />
        )}
      </section>

      <section className="mt-10">
        <h2 className="text-2xl text-foreground">Este año y los anteriores</h2>
        <div className="mb-4 mt-1">
          <p className="text-muted">Cada línea es un año, de enero a diciembre.</p>
          {recordSentence && (
            <p className="mt-3 max-w-2xl border-l-4 border-foreground pl-3 text-[17px] font-semibold leading-snug text-foreground">
              {recordSentence}
            </p>
          )}
        </div>
        {data && values ? (
          <Suspense fallback={<div className="h-80" />}>
            <YearsChart
              dates={data.dates}
              values={values}
              highlight={recordYear(record)}
              ariaLabel={`Agua embalsada ${where} cada año desde 1988`}
            />
          </Suspense>
        ) : failed ? (
          <ErrorState message={error?.message ?? "No hay histórico de esta cuenca."} onRetry={() => refetch()} />
        ) : (
          <div className="h-80" />
        )}
      </section>
    </>
  );
}

const toSeries = (history: ReservoirSnapshot["history"]) => ({
  dates: history.map(([date]) => date),
  values: history.map(([, percent]) => percent),
});
