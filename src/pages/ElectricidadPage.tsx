import { Suspense } from "react";
import { Link } from "react-router-dom";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import type { Electricity } from "@/lib/api/electricidad";
import {
  SOURCES,
  bySize,
  electricityDescription,
  electricityTitle,
  formatShare,
  lastWeekOf,
  pointsText,
  shareOf,
} from "@/lib/electricidad";
import { formatVolume } from "@/lib/embalses";
import { formatDate } from "@/lib/format";
import { changeText, percentChange, weekText } from "@/lib/hidraulica";
import { lazyChart } from "@/lib/lazyChart";
import { useElectricity } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

const MixChart = lazyChart(() => import("@/components/electricidad/MixChart"));
const YearChart = lazyChart(() => import("@/components/electricidad/YearChart"));

const TITLE = "De dónde sale la electricidad";
const LINK = "underline underline-offset-2 hover:text-accent";

export default function ElectricidadPage() {
  const { data, isError, error, refetch } = useElectricity();
  useDocumentMeta(data ? electricityTitle(data) : "Electricidad en España", data ? electricityDescription(data) : undefined);
  if (data) return <Content data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando la electricidad…" />;
}

function Content({ data }: { data: Electricity }) {
  const week = lastWeekOf(data);
  const { normal, lastYear, years } = data;
  const dates = weekText(week.start, week.end);
  const [first, second, third] = bySize(week);
  const demandNormal = percentChange(week.demand, normal.demand);
  const demandLastYear = percentChange(week.demand, lastYear.demand);

  // The comparisons go in the text: «igual» alone says little.
  const figures: [value: string, label: string][] = [
    [formatShare(week.renewable), `renovable ${dates}`],
    [`${formatVolume(week.total)} GWh`, "producidos en España esa semana"],
    [`${formatVolume(week.demand)} GWh`, "consumidos"],
  ];

  return (
    <div>
      <PageHeader
        title={TITLE}
        description={
          <>
            Cuánta electricidad producen cada semana las centrales de España, fuente a fuente, cuánta es renovable y
            cuánta se consume, con los datos de Red Eléctrica.
          </>
        }
      />

      <dl className="grid gap-x-8 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-3">
        {figures.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mb-1 whitespace-nowrap font-heading text-3xl font-medium leading-none text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-6 max-w-2xl text-[17px] leading-relaxed">
        {capitalize(dates)}, el <strong className="font-semibold">{formatShare(week.renewable)}</strong> de la
        electricidad producida en España salió de fuentes renovables: {pointsText(week.renewable, lastYear.renewable)}{" "}
        hace un año ({formatShare(lastYear.renewable)}) y {pointsText(week.renewable, normal.renewable)} lo normal en
        esas fechas ({formatShare(normal.renewable)}). La que más produjo fue {first.the} ({formatShare(first.share)}),
        seguida de {second.the} ({formatShare(second.share)}) y {third.the} ({formatShare(third.share)}).
      </p>
      <p className="mt-4 max-w-2xl text-[17px] leading-relaxed">
        Se consumieron <strong className="font-semibold">{formatVolume(week.demand)} GWh</strong>
        {demandNormal !== null && <>, {changeText(demandNormal)} lo normal</>}
        {demandLastYear !== null && <> y {changeText(demandLastYear)} hace un año</>}. Lo normal es la media de los{" "}
        {years} años anteriores.
      </p>

      <section className="mt-12" aria-labelledby="fuentes">
        <h2 id="fuentes" className="text-2xl text-foreground">
          Fuente a fuente
        </h2>
        <p className="mb-4 mt-1 max-w-2xl text-muted">La electricidad producida {dates}, de cada fuente.</p>
        <MixBar data={data} />
        <MixTable data={data} />
        <p className="mt-2 text-xs text-muted">Fuente: Red Eléctrica (REData). Datos actualizados el {formatDate(data.updated)}.</p>
      </section>

      <section className="mt-12" aria-labelledby="semanas">
        <h2 id="semanas" className="text-2xl text-foreground">
          Semana a semana
        </h2>
        <p className="mb-4 mt-1 max-w-2xl text-muted">GWh producidos cada semana del último año, por fuente.</p>
        <Suspense fallback={<div className="h-90" />}>
          <MixChart weeks={data.weeks} />
        </Suspense>

        <h3 className="mt-10 text-lg font-semibold text-foreground">Cuánta es renovable</h3>
        <p className="mb-4 mt-1 text-muted">Porcentaje de la electricidad que salió de fuentes renovables, y un año antes.</p>
        <Suspense fallback={<div className="h-65" />}>
          <YearChart
            weeks={data.weeks}
            what="renewable"
            label="Porcentaje de electricidad renovable cada semana del último año, frente al año anterior"
          />
        </Suspense>

        <h3 className="mt-10 text-lg font-semibold text-foreground">Cuánta se consume</h3>
        <p className="mb-4 mt-1 text-muted">GWh consumidos en España cada semana, y un año antes.</p>
        <Suspense fallback={<div className="h-65" />}>
          <YearChart
            weeks={data.weeks}
            what="demand"
            label="Electricidad consumida en España cada semana del último año, frente al año anterior"
          />
        </Suspense>
        <p className="mt-2 text-xs text-muted">Fuente: Red Eléctrica (REData). Datos actualizados el {formatDate(data.updated)}.</p>
      </section>

      <HowItsCounted years={years} />
      <ElectricitySource updated={data.updated} />
    </div>
  );
}

/** One bar with the share of each source, in the prerendered HTML. */
function MixBar({ data }: { data: Electricity }) {
  const week = lastWeekOf(data);
  return (
    <div aria-hidden="true" className="mb-4 flex h-6 w-full overflow-hidden border border-foreground">
      {SOURCES.map((s) => (
        <div key={s.key} style={{ width: `${shareOf(week, s.key)}%`, background: s.color }} title={s.label} />
      ))}
    </div>
  );
}

function MixTable({ data }: { data: Electricity }) {
  const week = lastWeekOf(data);
  const { lastYear, normal } = data;
  const cell = "py-1.5 pl-2 pr-2 text-right tabular-nums whitespace-nowrap";
  return (
    <div className="overflow-x-auto">
      <table className="w-full max-w-3xl border-separate border-spacing-0 text-sm leading-snug">
        <caption className="sr-only">Electricidad producida {weekText(week.start, week.end)}, por fuente, en GWh</caption>
        <thead>
          <tr>
            {["Fuente", "GWh", "Del total", "Hace un año", "Lo normal"].map((h, i) => (
              <th
                key={h}
                scope="col"
                className={`border-y border-foreground px-2 py-2 font-semibold whitespace-nowrap ${i === 0 ? "pl-0 text-left" : "text-right"}`}
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SOURCES.map((s) => (
            <tr key={s.key}>
              <th scope="row" className="py-1.5 pr-2 text-left font-normal">
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden="true" className="inline-block size-3 shrink-0" style={{ background: s.color }} />
                  {s.label}
                  {s.renewable && <span className="sr-only"> (renovable)</span>}
                </span>
              </th>
              <td className={cell}>{formatVolume(week.mix[s.key])}</td>
              <td className={cell}>{formatShare(shareOf(week, s.key))}</td>
              <td className={`${cell} text-muted`}>{formatVolume(lastYear.mix[s.key])}</td>
              <td className={`${cell} text-muted`}>{formatVolume(normal.mix[s.key])}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="font-semibold">
          <tr>
            <th scope="row" className="border-t border-foreground py-2 pr-2 text-left">
              Total
            </th>
            <td className={`${cell} border-t border-foreground`}>{formatVolume(week.total)}</td>
            <td className={`${cell} border-t border-foreground`}>{formatShare(100)}</td>
            <td className={`${cell} border-t border-foreground`}>{formatVolume(lastYear.total)}</td>
            <td className={`${cell} border-t border-foreground`}>{formatVolume(normal.total)}</td>
          </tr>
          <tr>
            <th scope="row" className="py-1.5 pr-2 text-left font-normal">
              Renovable
            </th>
            <td className={cell} />
            <td className={cell}>{formatShare(week.renewable)}</td>
            <td className={cell}>{formatShare(lastYear.renewable)}</td>
            <td className={cell}>{formatShare(normal.renewable)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function HowItsCounted({ years }: { years: number }) {
  return (
    <section className="mt-12 max-w-2xl" aria-labelledby="como">
      <h2 id="como" className="text-2xl text-foreground">
        Cómo se cuenta
      </h2>
      <ul className="mt-3 list-disc space-y-2 pl-5 text-muted">
        <li>
          Es la electricidad de toda España, con las islas, Ceuta y Melilla, de lunes a domingo. Un GWh es un millón de
          kilovatios hora: lo que gastan en un año unos 300 hogares.
        </li>
        <li>
          Son renovables la eólica, la solar, la hidráulica y otras como la biomasa o el biogás. «Carbón y otras» junta
          el carbón, los motores y turbinas que dan luz a las islas y los residuos no renovables.
        </li>
        <li>
          Se suele producir algo más de lo que se consume en España: la diferencia se vende a otros países o sirve para
          subir agua a los embalses y guardarla.
        </li>
        <li>
          «Hace un año» es la misma semana 52 semanas antes, para que empiece también en lunes. Lo normal es la media de
          esa semana en los {years} años anteriores.{" "}
          <Link to="/embalses" className={LINK}>
            La hidráulica, junto al agua de los embalses
          </Link>
          .
        </li>
      </ul>
    </section>
  );
}

/**
 * Attribution required by the legal notice of Red Eléctrica (§5.1): Red Eléctrica named clearly as the source
 * of the information and the data, its meaning unaltered and the date of the last update. No logos, and no
 * download: the notice doesn't allow redistributing.
 */
function ElectricitySource({ updated }: { updated: string }) {
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Fuente de la información y de los datos:{" "}
        <a href="https://www.ree.es/es/datos/apidatos" target="_blank" rel="noreferrer" className={LINK}>
          Red Eléctrica
        </a>{" "}
        (REData: estructura de la generación y evolución de la demanda, toda España). Fecha de la última
        actualización de los datos: {formatDate(updated)}. Los últimos días pueden cambiar cuando Red Eléctrica cierre
        sus cifras.
      </p>
      <p>
        Las sumas por semana, la agrupación de sus tecnologías en ocho fuentes, los porcentajes y las comparaciones son
        nuestras, hechas con esos datos sin cambiarlos. Esta página no es de Red Eléctrica ni cuenta con su respaldo.
      </p>
    </div>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
