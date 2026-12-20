import { Suspense } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import { EURIBOR, MORTGAGE_RATE, type SeriesIndicator } from "@/constants/ineIndicators";
import type { MortgageSeries } from "@/lib/api/hipotecas";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import {
  changeText,
  euriborDescription,
  euriborTitle,
  formatRate,
  latestReading,
  recentMonths,
  yearlyAverages,
  type Reading,
} from "@/lib/hipotecas";
import { lazyChart } from "@/lib/lazyChart";
import { periodText } from "@/lib/pagesSeo";
import { useMortgageSeries } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const IneChart = lazyChart(() => import("@/components/charts/IneChart"));

const LINK = "underline underline-offset-2 hover:text-accent";

/** Both series in one chart, since 1999. */
const BOTH: SeriesIndicator = {
  id: "euribor-e-hipotecas",
  theme: "hipotecas",
  title: "Euríbor a un año y tipo medio de las hipotecas desde 1999",
  description: "",
  unit: "%",
  decimals: 3,
  kind: "line",
  series: [
    { cod: EURIBOR, label: "Euríbor", color: "ink" },
    { cod: MORTGAGE_RATE, label: "Hipotecas (IRPH)", color: "rust" },
  ],
  source: "",
};

export default function EuriborPage() {
  const { data, isError, error, refetch } = useMortgageSeries();
  useDocumentMeta(euriborTitle(data), euriborDescription(data));
  if (data) return <Euribor data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando el Euríbor…" />;
}

function Euribor({ data }: { data: MortgageSeries }) {
  const euribor = latestReading(data[EURIBOR]);
  const mortgage = latestReading(data[MORTGAGE_RATE]);

  return (
    <div>
      <PageHeader
        title="Euríbor hoy"
        description="El Euríbor a un año, el índice al que se ligan casi todas las hipotecas variables, y el interés medio de las hipotecas que se firman en España, mes a mes desde 1999."
      />

      <dl className="grid gap-x-10 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-2">
        {euribor && (
          <Figure label="Euríbor a un año" reading={euribor} points={data[EURIBOR]} note="Media del mes" />
        )}
        {mortgage && (
          <Figure
            label="Tipo medio de las hipotecas"
            reading={mortgage}
            points={data[MORTGAGE_RATE]}
            note="TAE media de las hipotecas nuevas (IRPH de entidades)"
          />
        )}
      </dl>

      <p className="mt-6 max-w-2xl text-[17px] leading-relaxed">
        El Euríbor que cuenta para una hipoteca es la media de un mes, no el de un día. El Banco de España publica la
        de cada mes en los primeros días del siguiente. Las hipotecas variables se revisan cada seis o doce meses con el
        Euríbor del mes que diga el contrato, más un diferencial fijo.
      </p>

      <section className="mt-12">
        <h2 className="mb-4 text-2xl text-foreground">Cómo ha cambiado desde 1999</h2>
        <Suspense fallback={<Spinner />}>
          <IneChart indicator={BOTH} data={data} />
        </Suspense>
      </section>

      <div className="mt-12 grid gap-x-10 gap-y-12 lg:grid-cols-2">
        <section>
          <h2 className="mb-2 text-2xl text-foreground">El Euríbor de cada mes</h2>
          <RateTable
            caption="Media de cada mes, en los dos últimos años."
            first="Mes"
            rows={recentMonths(data, 24).map((r) => ({ key: r.period, label: formatEuroPeriod(r.period), ...r }))}
          />
        </section>
        <section>
          <h2 className="mb-2 text-2xl text-foreground">El Euríbor de cada año</h2>
          <RateTable
            caption="Media de los meses de cada año."
            first="Año"
            rows={yearlyAverages(data).map((r) => ({
              key: r.year,
              label: r.months < 12 ? `${r.year} (hasta ${periodText(`${r.year}-${String(r.months).padStart(2, "0")}`).replace(/ de \d{4}$/, "")})` : r.year,
              ...r,
            }))}
          />
        </section>
      </div>

      <p className="mt-10 text-[15px] text-muted">
        Más series de la economía, el empleo y la vivienda, en{" "}
        <Link to="/indicadores#hipotecas" className={LINK}>
          Indicadores
        </Link>
        .
      </p>

      <div className="mt-6 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
        <p>
          Origen de los datos:{" "}
          <a
            href="https://www.bde.es/webbe/es/estadisticas/temas/tipos-interes.html"
            target="_blank"
            rel="noreferrer"
            className={LINK}
          >
            Banco de España
          </a>
          , tipos de interés de referencia oficiales del mercado hipotecario, que se publican también en el BOE. El
          Euríbor lo calcula el European Money Markets Institute (EMMI); el Banco de España publica su media de cada mes.
          {euribor && <> Último dato del Euríbor: {periodText(euribor.period)}.</>}
          {mortgage && <> Último dato del tipo de las hipotecas: {periodText(mortgage.period)}.</>} Las medias de cada
          año son nuestras.
        </p>
        <p>
          Nuestros datos: las dos series, mes a mes{" "}
          <a href="/data/hipotecas.json" download className={LINK}>
            (JSON)
          </a>
          .
        </p>
      </div>
    </div>
  );
}

function Figure({
  label,
  reading,
  points,
  note,
}: {
  label: string;
  reading: Reading;
  points: MortgageSeries[string] | undefined;
  note: string;
}) {
  const month = changeText(points, reading, -1);
  const year = changeText(points, reading, -12);
  return (
    <div>
      <dt className="text-xl text-foreground">{label}</dt>
      <dd className="mt-1">
        <span className="font-heading text-5xl font-medium leading-none tabular-nums text-foreground">
          {formatRate(reading.value)}
        </span>{" "}
        <span className="text-lg text-muted">en {periodText(reading.period)}</span>
        <p className="mt-2 text-[15px] leading-snug text-muted">
          {note}. {month && <>{capitalize(month)}. </>}
          {year && <>{capitalize(year)}.</>}
        </p>
      </dd>
    </div>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

interface RateRow {
  key: string;
  label: string;
  euribor: number | null;
  mortgage: number | null;
}

function RateTable({ caption, first, rows }: { caption: string; first: string; rows: RateRow[] }) {
  return (
    <div className="border-b border-foreground">
      <table className="w-full">
        <caption className="mb-2 text-left text-sm text-muted">{caption}</caption>
        <thead className="text-left text-sm text-muted">
          <tr className="border-b border-foreground">
            <th className="py-2 pr-3 font-medium">{first}</th>
            <th className="py-2 pr-3 text-right font-medium">Euríbor</th>
            <th className="py-2 text-right font-medium">Hipotecas</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-b border-border">
              <th scope="row" className="py-2 pr-3 text-left font-medium text-foreground">
                {r.label}
              </th>
              <td className="py-2 pr-3 text-right tabular-nums text-foreground">{r.euribor == null ? "—" : formatRate(r.euribor)}</td>
              <td className="py-2 text-right tabular-nums text-muted">{r.mortgage == null ? "—" : formatRate(r.mortgage)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
