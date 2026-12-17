import type { FuelPrices } from "@/lib/api/carburantes";
import { pricesWhen } from "@/lib/carburantes";

const LINK = "underline underline-offset-2 hover:text-accent";

/** Attribution that the CC BY 4.0 licence of the Ministry asks for, with the date of the prices and our files. */
export function FuelSource({ data }: { data: FuelPrices }) {
  const { source } = data;
  return (
    <div className="mt-10 max-w-2xl space-y-2 text-xs leading-relaxed text-muted">
      <p>
        Origen de los datos:{" "}
        <a href={source.url} target="_blank" rel="noreferrer" className={LINK}>
          {source.name}
        </a>{" "}
        del {source.author}, con licencia{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/deed.es" target="_blank" rel="noreferrer" className={LINK}>
          {source.license}
        </a>
        . Precios del {pricesWhen(data.date, data.time)} (hora peninsular), que cada gasolinera comunica al Ministerio.
        Las medias son nuestras.
      </p>
      <p>
        Nuestros datos: medias de hoy{" "}
        <a href="/data/carburantes.json" download className={LINK}>
          (JSON)
        </a>
        , gasolineras más baratas de cada provincia{" "}
        <a href="/data/carburantes-gasolineras.json" download className={LINK}>
          (JSON)
        </a>{" "}
        y una media por día{" "}
        <a href="/data/carburantes-historico.json" download className={LINK}>
          (JSON)
        </a>
        .
      </p>
    </div>
  );
}
