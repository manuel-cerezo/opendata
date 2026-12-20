import { Suspense } from "react";
import { Link } from "react-router-dom";
import { lazyChart } from "@/lib/lazyChart";
import type { Reservoir } from "@/lib/api/embalses";
import type { HydroPower as HydroData } from "@/lib/api/hidraulica";
import { formatVolume, storedEnergy } from "@/lib/embalses";
import { formatDate } from "@/lib/format";
import { changeText, formatPercentChange, lastingText, monthText, percentChange, weekText } from "@/lib/hidraulica";
import { useHydroPower } from "@/lib/queries";

const HydroChart = lazyChart(() => import("@/components/embalses/HydroChart"));

/** What the hydro power plants really produce, next to what the stored water could. */
export function HydroPower({ reservoirs }: { reservoirs: Reservoir[] }) {
  const { data } = useHydroPower();
  // Apart from the bulletin: without it, the rest of the page still makes sense.
  if (!data) return null;
  return <Content data={data} reservoirs={reservoirs} />;
}

function Content({ data, reservoirs }: { data: HydroData; reservoirs: Reservoir[] }) {
  const { week, months, years } = data;
  const normal = percentChange(week.energy, week.normal);
  const lastYear = percentChange(week.energy, week.lastYear);
  const month = months.at(-1)!;
  const monthNormal = percentChange(month.energy, month.normal);
  const stored = storedEnergy(reservoirs);
  const dates = weekText(week.start, week.end);

  const figures: [value: string, label: string][] = [[`${formatVolume(week.energy)} GWh`, `producidos ${dates}`]];
  if (normal !== null) figures.push([formatPercentChange(normal), "respecto a lo normal esa semana"]);
  figures.push([`${Math.round(week.share)} %`, "de toda la electricidad de España"]);

  return (
    <section className="mt-10">
      <h2 className="text-2xl text-foreground">La electricidad que producen</h2>
      <p className="mb-4 mt-1 max-w-2xl text-muted">
        Lo que han producido de verdad las centrales hidráulicas de España, con o sin embalse.{" "}
        <Link to="/electricidad" className="underline underline-offset-2 hover:text-accent">
          Toda la electricidad, fuente a fuente
        </Link>
        .
      </p>

      <dl className="grid gap-x-8 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-3">
        {figures.map(([value, label]) => (
          <div key={label} className="flex flex-col-reverse justify-end">
            <dt className="text-sm text-muted">{label}</dt>
            <dd className="mb-1 whitespace-nowrap font-heading text-3xl font-medium leading-none text-foreground">{value}</dd>
          </div>
        ))}
      </dl>

      <p className="mt-4 max-w-2xl text-muted">
        Las centrales hidráulicas produjeron{" "}
        <strong className="font-semibold text-foreground">{formatVolume(week.energy)} GWh</strong> {dates}
        {normal !== null && <>: {changeText(normal)} lo normal en esas fechas</>}
        {lastYear !== null && <>{normal !== null ? " y " : ": "}{changeText(lastYear)} hace un año</>}. En{" "}
        {monthText(month.month)}, {formatVolume(month.energy)} GWh
        {monthNormal !== null && <>, {changeText(monthNormal)} lo normal</>}. Lo normal es la media de los {years} años
        anteriores.
      </p>

      {stored && (
        <p className="mt-4 max-w-2xl text-muted">
          Si siguieran a ese ritmo, el agua que guardan ahora los embalses con central (
          {formatVolume(stored.energy)} GWh) se acabaría en{" "}
          <strong className="font-semibold text-foreground">{lastingText(stored.energy, week.energy)}</strong>, sin contar la
          lluvia que llegue. Es una cuenta aproximada: parte de la electricidad hidráulica sale de centrales sin
          embalse, en los ríos.
        </p>
      )}

      <h3 className="mt-8 text-lg font-semibold text-foreground">Mes a mes</h3>
      <p className="mb-4 mt-1 text-muted">GWh producidos cada mes del último año, y lo normal.</p>
      <Suspense fallback={<div className="h-75" />}>
        <HydroChart months={months} years={years} />
      </Suspense>

      <HydroSource updated={data.updated} />
    </section>
  );
}

/** Attribution required by the reuse conditions of Red Eléctrica. */
function HydroSource({ updated }: { updated: string }) {
  return (
    <p className="mt-4 max-w-2xl text-xs leading-relaxed text-muted">
      Origen de los datos:{" "}
      <a
        href="https://www.ree.es/es/datos/generacion"
        target="_blank"
        rel="noreferrer"
        className="underline underline-offset-2 hover:text-accent"
      >
        Red Eléctrica
      </a>{" "}
      (REData, generación por tecnología, toda España). Última actualización: {formatDate(updated)}. Los últimos días
      pueden cambiar cuando Red Eléctrica cierre sus cifras.
    </p>
  );
}
