import { formatSupply, supplyCaveat, supplyNotes, supplySummary } from "@/lib/canaryWater";
import { formatDate } from "@/lib/format";
import type { IslandZone } from "@/lib/islands";
import { useCanaryWater } from "@/lib/queries";

/** The desalinated and reclaimed water of a Canary island in the last years; also in the prerendered HTML. */
export function CanaryWaterSupply({ zone }: { zone: IslandZone }) {
  const { data } = useCanaryWater(zone.group === "canarias");
  const island = data?.islands[zone.slug];
  if (!data || !island) return null;
  const caveat = supplyCaveat(zone, data);
  const notes = supplyNotes(zone, data);

  return (
    <section id="agua-desalada" className="mt-10 max-w-2xl">
      <h2 className="text-2xl text-foreground">Agua desalada y regenerada</h2>
      <p className="mt-1 text-[17px] leading-relaxed">
        El agua desalada es agua de mar o salobre a la que se le quita la sal. La regenerada es agua residual que, después
        de depurarla, se trata otra vez para poder usarla de nuevo, por ejemplo para regar.
      </p>
      <p className="mt-3 text-[17px] leading-relaxed">{supplySummary(zone, data)} Un hm³ son mil millones de litros.</p>

      {/* Savia's table (sv-table), flush with the text: no padding at the edges. */}
      <table className="sv-table mt-5">
        <caption className="sv-table__caption">Agua suministrada en {zone.name} cada año hidrológico, en hm³</caption>
        <thead>
          <tr>
            <th scope="col" className="pl-0">Año</th>
            <th scope="col" className="sv-table__num">Desalada</th>
            <th scope="col" className="sv-table__num pr-0">Regenerada</th>
          </tr>
        </thead>
        <tbody>
          {data.years
            .map((year, i) => (
              <tr key={year}>
                <th scope="row" className="pl-0 font-medium">{year}</th>
                <Cell value={island.desalinated[i]} />
                <Cell value={island.reclaimed[i]} last />
              </tr>
            ))
            .reverse()}
        </tbody>
      </table>

      <p className="mt-3 text-sm text-muted">
        {[caveat, ...notes].filter(Boolean).join(" ")}
        {(caveat || notes.length > 0) && " "}
        El Ministerio avisa de que estos datos tienen incertidumbre y de que a menudo no se actualizan cada año.
      </p>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Fuente: {data.source},{" "}
        <a href={data.url} target="_blank" rel="noreferrer" className="sv-link">
          informe de seguimiento de los planes hidrológicos de {data.report}
        </a>
        {data.draft && " (avance)"},{" "}
        <a href={island.sheet} target="_blank" rel="noreferrer" className="sv-link">
          ficha de {zone.name}
        </a>
        , apartado 2.3, «volumen suministrado». Fichas subidas el {formatDate(data.updated)}.{" "}
        <a href="/data/agua-canarias.json" download className="sv-link">
          Datos en JSON
        </a>
        .
      </p>
    </section>
  );
}

function Cell({ value, last = false }: { value: number | null; last?: boolean }) {
  return (
    <td className={`sv-table__num ${last ? "pr-0" : ""} ${value === null ? "text-muted" : ""}`}>
      {value === null ? "Sin dato" : formatSupply(value)}
    </td>
  );
}
