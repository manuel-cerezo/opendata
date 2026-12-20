import { Link } from "react-router-dom";
import { FuelEvolution, FuelFigures, HowItsCounted } from "@/components/carburantes/FuelParts";
import { FuelSource } from "@/components/carburantes/FuelSource";
import { fuelColumns } from "@/components/carburantes/fuelColumns";
import { FooterCell, SortableTable } from "@/components/map/SortableTable";
import { PageHeader } from "@/components/ui/PageHeader";
import { ErrorState, Spinner } from "@/components/ui/States";
import type { Fuel, FuelPrices } from "@/lib/api/carburantes";
import {
  extremes,
  formatPrice,
  fuelProvincePath,
  fuelProvinces,
  fuelSpainDescription,
  fuelSpainTitle,
  pricesWhen,
  type FuelProvince,
} from "@/lib/carburantes";
import { formatNumber } from "@/lib/format";
import { useFuelPrices } from "@/lib/queries";
import { useDocumentMeta } from "@/lib/useDocumentMeta";

export default function CarburantesPage() {
  const { data, isError, error, refetch } = useFuelPrices();
  useDocumentMeta(
    data ? fuelSpainTitle(data.date) : "Precio de la gasolina y el diésel hoy",
    data ? fuelSpainDescription(data) : undefined,
  );
  if (data) return <Prices data={data} />;
  if (isError) return <ErrorState message={error.message} onRetry={() => refetch()} />;
  return <Spinner label="Cargando precios…" />;
}

function Prices({ data }: { data: FuelPrices }) {
  const provinces = fuelProvinces(data);
  const { spain } = data;
  const petrol = extremes(provinces, "g95");
  const diesel = extremes(provinces, "goa");

  return (
    <div>
      <PageHeader
        title="Precio de la gasolina y el diésel hoy"
        description={
          <>
            Lo que cuesta de media un litro en España y en cada provincia, con los precios de las{" "}
            {formatNumber(Math.max(spain.g95Stations, spain.goaStations))} gasolineras que los comunican al Ministerio.
            Son los del {pricesWhen(data.date, data.time)}.
          </>
        }
      />

      <FuelFigures prices={spain} />

      {petrol && diesel && (
        <p className="mt-6 max-w-2xl text-[17px] leading-relaxed">
          La gasolina más barata está en <ProvinceLink p={petrol.cheapest} fuel="g95" /> y la más cara, en{" "}
          <ProvinceLink p={petrol.dearest} fuel="g95" />. El diésel más barato, en <ProvinceLink p={diesel.cheapest} fuel="goa" />, y
          el más caro, en <ProvinceLink p={diesel.dearest} fuel="goa" />.{" "}
          <Link to="/?capa=carburantes" className="font-semibold text-accent underline underline-offset-3">
            Míralo en el mapa
          </Link>
          .
        </p>
      )}

      <section className="mt-12" id="provincias">
        <h2 className="mb-2 text-2xl text-foreground">Precio en cada provincia</h2>
        <div className="flex max-h-[38rem] flex-col overflow-hidden border-b border-foreground">
          <SortableTable
            caption={
              <span className="block text-sm leading-relaxed text-muted">
                Precio medio por litro el {pricesWhen(data.date, data.time)}. «Frente a España» son los céntimos de más
                o de menos que la media de España. Pulsa en una provincia para ver sus gasolineras más baratas.
              </span>
            }
            columns={fuelColumns(spain)}
            rows={provinces}
            rowKey={(p) => p.code}
            initialSort={{ column: "name", direction: "ascending" }}
            footer={
              <tr>
                <FooterCell first>España</FooterCell>
                <FooterCell numeric>{spain.g95 === null ? "—" : `${formatPrice(spain.g95)} €`}</FooterCell>
                <FooterCell />
                <FooterCell numeric>{spain.goa === null ? "—" : `${formatPrice(spain.goa)} €`}</FooterCell>
                <FooterCell />
              </tr>
            }
          />
        </div>
      </section>

      <FuelEvolution place="España" />

      <HowItsCounted />

      <FuelSource data={data} />
    </div>
  );
}

function ProvinceLink({ p, fuel }: { p: FuelProvince; fuel: Fuel }) {
  return (
    <>
      <Link to={fuelProvincePath(p.name)} className="font-semibold underline underline-offset-3 hover:text-accent">
        {p.name}
      </Link>{" "}
      ({formatPrice(p.prices[fuel]!)} €)
    </>
  );
}
