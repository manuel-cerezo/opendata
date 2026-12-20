import { Link, useParams } from "react-router-dom";
import { FuelEvolution, FuelFigures, FuelProvinceList, HowItsCounted } from "@/components/carburantes/FuelParts";
import { FuelSource } from "@/components/carburantes/FuelSource";
import { ProvinceLinks } from "@/components/ProvinceLinks";
import { EmptyState, ErrorState, Spinner } from "@/components/ui/States";
import { PageHeader } from "@/components/ui/PageHeader";
import type { CheapestStations, FuelPrices } from "@/lib/api/carburantes";
import {
  FUEL_KEYS,
  FUEL_PATH,
  FUELS,
  formatPrice,
  fuelProvinceDescription,
  fuelProvinces,
  fuelProvinceTitle,
  pricesWhen,
  type FuelProvince,
} from "@/lib/carburantes";
import { useCheapestStations, useFuelPrices } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

/** Where the Ministry lets anyone find every station and its prices. */
const GEOPORTAL = "https://geoportalgasolineras.es/geoportal-instalaciones/Inicio";

export default function CarburantesProvinciaPage() {
  const { slug } = useParams<{ slug: string }>();
  const prices = useFuelPrices();
  const stations = useCheapestStations();
  const provinces = prices.data ? fuelProvinces(prices.data) : [];
  const province = provinces.find((p) => p.slug === slug);

  useDocumentMeta(
    province && prices.data ? fuelProvinceTitle(province.name, province.prices, prices.data.date) : "Precio de la gasolina por provincia",
    province && prices.data ? fuelProvinceDescription(province.name, province.prices, prices.data.date) : undefined,
  );

  if (prices.data && province) {
    return <Sheet province={province} provinces={provinces} data={prices.data} stations={stations.data} />;
  }
  if (prices.data) {
    return (
      <EmptyState title="No encontramos esa provincia">
        Busca la tuya en la{" "}
        <Link to={`${FUEL_PATH}#provincias`} className="text-accent underline underline-offset-2">
          lista de provincias
        </Link>
        .
      </EmptyState>
    );
  }
  if (prices.isError) return <ErrorState message={prices.error.message} onRetry={() => prices.refetch()} />;
  return <Spinner label="Cargando precios…" />;
}

interface SheetProps {
  province: FuelProvince;
  provinces: FuelProvince[];
  data: FuelPrices;
  stations: CheapestStations | undefined;
}

function Sheet({ province: p, provinces, data, stations }: SheetProps) {
  const { g95, goa } = p.prices;
  return (
    <div>
      {/* The same path as the BreadcrumbList of the page (see seo.ts). */}
      <nav aria-label="Migas de pan" className="font-semibold">
        <Link to={FUEL_PATH} className="text-accent underline underline-offset-3">
          Todas las provincias
        </Link>
      </nav>
      <div className="mt-4">
        <PageHeader
          title={`Precio de la gasolina y el diésel en ${p.name} hoy`}
          description={
            g95 !== null && goa !== null
              ? `Un litro de gasolina 95 cuesta de media ${formatPrice(g95)} € en ${p.name}, y uno de diésel, ` +
                `${formatPrice(goa)} €. Son los precios de sus ${Math.max(p.prices.g95Stations, p.prices.goaStations)} ` +
                `gasolineras el ${pricesWhen(data.date, data.time)}.`
              : undefined
          }
        />
      </div>

      <FuelFigures prices={p.prices} spain={data.spain} />

      <section className="mt-12">
        <h2 className="text-2xl text-foreground">Las gasolineras más baratas</h2>
        <p className="mt-1 mb-4 max-w-2xl text-[15px] text-muted">
          Las cinco de {p.name} con el precio más bajo el {pricesWhen(data.date, data.time)}. Los precios cambian a lo
          largo del día: comprueba el del momento en el{" "}
          <a href={GEOPORTAL} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-accent">
            Geoportal de Gasolineras
          </a>{" "}
          del Ministerio.
        </p>
        {stations ? (
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
            {FUEL_KEYS.map((fuel) => (
              <div key={fuel}>
                <h3 className="border-b border-foreground pb-1 text-xl text-foreground">{FUELS[fuel].label}</h3>
                <ol>
                  {(stations.provinces[p.code]?.[fuel] ?? []).map((s, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-4 border-b border-border py-2">
                      <span className="min-w-0">
                        <span className="block font-semibold leading-snug">{s.name || "Gasolinera"}</span>
                        <span className="block text-sm leading-snug text-muted">
                          {s.address}, {s.town}
                        </span>
                      </span>
                      <span className="whitespace-nowrap font-semibold tabular-nums">{formatPrice(s.price)} €</span>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        ) : (
          <Spinner label="Cargando gasolineras…" />
        )}
      </section>

      <FuelEvolution code={p.code} place={p.name} />

      <HowItsCounted />

      <ProvinceLinks name={p.name} current="carburantes" />

      <section className="mt-12">
        <h2 className="mb-4 text-2xl text-foreground">Otras provincias</h2>
        <FuelProvinceList provinces={provinces} current={p.code} />
      </section>

      <FuelSource data={data} />
    </div>
  );
}
