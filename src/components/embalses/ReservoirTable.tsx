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
    <table className="w-full">
      <thead className="text-left text-sm text-muted">
        <tr className="border-b border-foreground">
          <th className="py-2 pr-3 font-medium">Embalse</th>
          <th className="w-28 py-2 pr-3 font-medium sm:w-44">Lleno</th>
          <th className="py-2 text-right font-medium">Agua (hm³)</th>
          <th className="hidden py-2 pl-3 text-right font-medium sm:table-cell">Esta semana</th>
        </tr>
      </thead>
      <tbody>
        {reservoirs.map((r) => (
          <tr key={r.id} className="border-b border-border">
            <td className="py-2.5 pr-3 leading-snug">
              <Link
                to={`/embalses/${r.slug}`}
                className="font-medium text-foreground underline-offset-2 hover:text-accent hover:underline"
              >
                {displayName(r.slug, r.name)}
              </Link>
              {showBasin && <span className="block text-sm text-muted">{r.basin}</span>}
            </td>
            <td className="py-2.5 pr-3">
              <span className="flex items-center gap-2.5">
                <span className="w-11 shrink-0 text-right font-semibold tabular-nums text-foreground">
                  {Math.round(fillPercent(r))} %
                </span>
                <FillBar percent={fillPercent(r)} />
              </span>
            </td>
            <td className="whitespace-nowrap py-2.5 text-right tabular-nums text-muted">
              <span className="text-foreground">{formatVolume(r.water)}</span> de {formatVolume(r.capacity)}
            </td>
            <td className="hidden py-2.5 pl-3 text-right tabular-nums text-muted sm:table-cell">
              {r.weekChange === null ? "Sin dato" : formatChange(r.weekChange)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
