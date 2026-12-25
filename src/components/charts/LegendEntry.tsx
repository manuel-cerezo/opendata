import type { ReactNode } from "react";

/**
 * An entry of a legend in HTML, not in the canvas: on a phone it wraps into lines, and it shows the
 * mark of its series (dashes, dots…), drawn in a box of 24 × 12. It goes in a list.
 */
export function LegendEntry({ name, children }: { name: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <svg width="24" height="12" className="shrink-0" aria-hidden="true">
        {children}
      </svg>
      {name}
    </li>
  );
}
