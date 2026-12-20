import { Suspense } from "react";
import { Link } from "react-router-dom";
import { ErrorState, Spinner } from "@/components/ui/States";
import type { Fuel, FuelAverages } from "@/lib/api/carburantes";
import { FUEL_KEYS, FUELS, centsText, formatPrice, fuelProvincePath, type FuelProvince } from "@/lib/carburantes";
import { lazyChart } from "@/lib/lazyChart";
import { useFuelHistory } from "@/lib/queries";

const FuelChart = lazyChart(() => import("@/components/charts/FuelChart"));

/** «0,6 céntimos menos que hace una semana», or nothing without that day. */
function weekText(prices: FuelAverages, fuel: Fuel): string | null {
  const now = prices[fuel];
  const before = prices[`${fuel}Week`];
  if (now === null || before == null) return null;
  return `${centsText(now, before)} hace una semana.`;
}

/** The price of each fuel, in big figures, against Spain (if given) and a week before. */
export function FuelFigures({ prices, spain }: { prices: FuelAverages; spain?: FuelAverages }) {
  return (
    <dl className="grid gap-x-10 gap-y-6 border-t border-foreground pt-4 sm:grid-cols-2">
      {FUEL_KEYS.map((fuel) => {
        const price = prices[fuel];
        const vsSpain = spain && price !== null && spain[fuel] !== null ? centsText(price, spain[fuel]!) : null;
        const week = weekText(prices, fuel);
        return (
          <div key={fuel}>
            <dt className="text-xl text-foreground">{FUELS[fuel].label}</dt>
            <dd className="mt-1">
              <span className="font-heading text-5xl font-medium leading-none tabular-nums text-foreground">
                {price === null ? "—" : formatPrice(price)}
              </span>{" "}
              <span className="text-lg text-muted">€/litro</span>
              <p className="mt-2 text-[15px] leading-snug text-muted">
                {vsSpain && <>{capitalize(vsSpain)} la media de España. </>}
                {week && capitalize(week)}
              </p>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Every province, each to its page, with the price of petrol. */
export function FuelProvinceList({ provinces, current }: { provinces: FuelProvince[]; current?: string }) {
  return (
    <ul className="grid grid-cols-1 gap-x-5 border-t border-foreground min-[420px]:grid-cols-2 sm:grid-cols-3 sm:gap-x-8 lg:grid-cols-4">
      {provinces.map((p) => (
        <li key={p.code}>
          <Link
            to={fuelProvincePath(p.name)}
            aria-current={p.code === current ? "page" : undefined}
            className="flex items-baseline justify-between gap-2 border-b border-border py-2 hover:bg-land aria-[current=page]:bg-land"
          >
            <span className="font-heading text-lg font-medium italic leading-tight text-foreground">{p.name}</span>
            <span className="whitespace-nowrap text-sm tabular-nums text-muted">
              {p.prices.g95 === null ? "—" : `${formatPrice(p.prices.g95)} €`}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** How the average price has changed, day by day (the history only loads here). */
export function FuelEvolution({ code, place }: { code?: string; place: string }) {
  const { data, isError, error, refetch } = useFuelHistory();
  const first = data?.dates[0];
  return (
    <section className="mt-12">
      <h2 className="text-2xl text-foreground">Cómo ha cambiado el precio</h2>
      <p className="mt-1 mb-4 max-w-2xl text-[15px] text-muted">
        Precio medio de cada día en {place}
        {first && `, desde el ${new Intl.DateTimeFormat("es-ES", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${first}T00:00:00Z`))}`}
        , en euros por litro.
      </p>
      {isError ? (
        <ErrorState message={error.message} onRetry={() => refetch()} />
      ) : data ? (
        <Suspense fallback={<Spinner />}>
          <FuelChart history={data} code={code} label={`Precio medio de la gasolina 95 y del diésel en ${place}, cada día`} />
        </Suspense>
      ) : (
        <Spinner label="Cargando la evolución…" />
      )}
    </section>
  );
}

/** What the averages are, shared with the page of each province. */
export function HowItsCounted() {
  return (
    <aside className="mt-12 max-w-2xl border-l-2 border-muted pl-4 text-muted" aria-label="Cómo se calcula">
      <h2 className="text-xl text-foreground">Cómo se calcula</h2>
      <p className="mt-1">
        Es la media de los precios de todas las gasolineras abiertas al público: cada una cuenta igual, venda mucho o
        poco. La gasolina es la 95 E5 y el diésel, el gasóleo A habitual, sin los «premium». Los precios cambian a lo
        largo del día y no incluyen los descuentos de tarjetas y clubes. Canarias, Ceuta y Melilla tienen otros
        impuestos, y la media de España incluye también sus gasolineras.
      </p>
    </aside>
  );
}
