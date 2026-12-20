import { Link } from "react-router-dom";
import { FillBar } from "@/components/embalses/FillBar";
import type { Reservoir } from "@/lib/api/embalses";
import { fillPercent, formatChange, formatVolume } from "@/lib/embalses";
import { displayName } from "@/lib/reservoirNames";

interface ReservoirTableProps {
  reservoirs: Reservoir[];
  /** Says which basin each one is in: for lists that mix several. */
  showBasin?: boolean;
}

export function ReservoirTable({ reservoirs, showBasin = false }: ReservoirTableProps) {
  return (
    // Savia's table (sv-table), flush with the text: no padding at the edges.
    <table className="sv-table">
      <thead>
        <tr>
          <th scope="col" className="pl-0">Embalse</th>
          <th scope="col" className="w-28 sm:w-44">Lleno</th>
          <th scope="col" className="sv-table__num">Agua (hm³)</th>
          <th scope="col" className="sv-table__num hidden pr-0 sm:table-cell">Esta semana</th>
        </tr>
      </thead>
      <tbody>
        {reservoirs.map((r) => (
          <tr key={r.id}>
            <td className="pl-0 leading-snug">
              <Link
                to={`/embalses/${r.slug}`}
                className="font-medium text-foreground underline-offset-2 hover:text-accent hover:underline"
              >
                {displayName(r.slug, r.name)}
              </Link>
              {showBasin && <span className="block text-sm text-muted">{r.basin}</span>}
            </td>
            <td>
              <span className="flex items-center gap-2.5">
                <span className="w-11 shrink-0 text-right font-medium text-foreground">
                  {Math.round(fillPercent(r))} %
                </span>
                <FillBar percent={fillPercent(r)} />
              </span>
            </td>
            <td className="sv-table__num whitespace-nowrap text-muted">
              <span className="text-foreground">{formatVolume(r.water)}</span> de {formatVolume(r.capacity)}
            </td>
            <td className="sv-table__num hidden pr-0 text-muted sm:table-cell">
              {r.weekChange === null ? "Sin dato" : formatChange(r.weekChange)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
