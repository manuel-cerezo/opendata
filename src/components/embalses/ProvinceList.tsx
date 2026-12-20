import { Link } from "react-router-dom";
import { fillPercent } from "@/lib/embalses";
import { provincePath, type Province } from "@/lib/provincias";

/** The provinces with reservoirs, each to its page, with how full they are. */
export function ProvinceList({ provinces, current }: { provinces: Province[]; current?: string }) {
  return (
    <ul className="grid grid-cols-2 gap-x-5 border-t border-foreground sm:grid-cols-3 sm:gap-x-8 lg:grid-cols-4">
      {provinces.map((p) => (
        <li key={p.slug}>
          <Link
            to={provincePath(p.name)}
            aria-current={p.name === current ? "page" : undefined}
            className="flex items-baseline justify-between gap-2 border-b border-border py-2 hover:bg-land aria-[current=page]:bg-land"
          >
            <span className="font-heading text-lg font-medium italic leading-tight text-water-line">{p.name}</span>
            <span className="font-semibold tabular-nums">{Math.round(fillPercent(p))} %</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
