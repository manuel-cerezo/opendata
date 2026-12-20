import { Link } from "react-router-dom";
import type { Reservoir } from "@/lib/api/embalses";
import { fillPercent, formatChange, weekMovers } from "@/lib/embalses";

/** The reservoirs that gained and lost the most water this week. */
interface WeekMoversProps {
  reservoirs: Reservoir[];
  count?: number;
  /** Says which basin each one is in: for lists that mix several. */
  showBasin?: boolean;
}

export function WeekMovers({ reservoirs, count = 5, showBasin = false }: WeekMoversProps) {
  const { rising, falling } = weekMovers(reservoirs, count);
  const list = { showBasin };
  return (
    <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
      <MoverList title="Los que más suben" empty="Ninguno ha subido esta semana." reservoirs={rising} {...list} />
      <MoverList title="Los que más bajan" empty="Ninguno ha bajado esta semana." reservoirs={falling} {...list} />
    </div>
  );
}

interface MoverListProps {
  title: string;
  empty: string;
  reservoirs: Reservoir[];
  showBasin: boolean;
}

function MoverList({ title, empty, reservoirs, showBasin }: MoverListProps) {
  return (
    <div>
      <h3 className="border-b border-foreground pb-2 text-lg font-semibold text-foreground">{title}</h3>
      {reservoirs.length === 0 ? (
        <p className="py-3 text-muted">{empty}</p>
      ) : (
        <ol>
          {reservoirs.map((r) => (
            <li key={r.id} className="flex items-baseline justify-between gap-4 border-b border-border py-2.5">
              <span className="min-w-0 leading-snug">
                <Link
                  to={`/embalses/${r.slug}`}
                  className="font-medium text-foreground underline-offset-2 hover:text-accent hover:underline"
                >
                  {r.name}
                </Link>
                <span className="block text-sm text-muted">
                  {showBasin && `${r.basin} · `}al {Math.round(fillPercent(r))} %
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-foreground">{formatChange(r.weekChange!)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
