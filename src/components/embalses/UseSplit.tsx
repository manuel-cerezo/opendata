import { FillBar } from "@/components/embalses/FillBar";
import type { Reservoir } from "@/lib/api/embalses";
import { USES, fillPercent, formatChange, formatVolume, groupByUse } from "@/lib/embalses";

/** How full the reservoirs are by what they are for. */
export function UseSplit({ reservoirs }: { reservoirs: Reservoir[] }) {
  return (
    <ul className="border-t border-fg">
      {groupByUse(reservoirs).map((g) => (
        <li
          key={g.use}
          className="grid grid-cols-[1fr_4.5rem_3rem] items-center gap-x-4 border-b border-border py-3 sm:grid-cols-[1fr_9rem_3rem_10.5rem]"
        >
          <span className="leading-snug">
            <span className="block font-semibold text-fg">
              {USES[g.use].name}{" "}
              <span className="font-normal text-muted">
                · {g.count} {g.count === 1 ? "embalse" : "embalses"}
              </span>
            </span>
            <span className="block text-sm text-muted">
              {USES[g.use].description}
              {g.weekChange !== null && ` · ${formatChange(g.weekChange)} esta semana`}
            </span>
          </span>
          <FillBar percent={fillPercent(g)} />
          <span className="text-right font-semibold tabular-nums">{Math.round(fillPercent(g))} %</span>
          <span className="hidden text-right text-sm tabular-nums text-muted sm:block">
            {formatVolume(g.water)} de {formatVolume(g.capacity)} hm³
          </span>
        </li>
      ))}
    </ul>
  );
}
