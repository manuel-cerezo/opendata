import { Link } from "react-router-dom";
import type { MissingReservoir } from "@/lib/api/embalses";
import { basinPath } from "@/lib/embalses";
import { formatDate } from "@/lib/format";

export function MissingReadings({ reservoirs = [], date }: { reservoirs?: MissingReservoir[]; date: string }) {
  if (!reservoirs.length) return null;
  return (
    <aside className="my-6 border-l-2 border-muted pl-4 text-muted" aria-label="Embalses sin dato">
      <h2 className="text-xl text-foreground">Sin dato esta semana</h2>
      <p className="mt-1">
        {reservoirs.length === 1 ? "Este embalse no aparece" : "Estos embalses no aparecen"} en los datos del
        Ministerio del {formatDate(date)}. {reservoirs.length === 1 ? "No significa que esté vacío." : "No significa que estén vacíos."} Las cifras de esta página
        cuentan solo los embalses con lectura.
      </p>
      <ul className="mt-2 space-y-1">
        {reservoirs.map((r) => (
          <li key={r.id}>
            <Link to={`/embalses/${r.slug}`} className="text-accent underline underline-offset-2">{r.name}</Link>
            {" · "}
            <Link to={basinPath(r.basin)} className="underline underline-offset-2">{r.basin}</Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
