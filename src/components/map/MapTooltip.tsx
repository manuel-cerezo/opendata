import type { PointerEvent, ReactNode } from "react";

/** Something under the mouse, and where the mouse is (in the window). */
export interface Hover<T> {
  item: T;
  x: number;
  y: number;
}

const GAP = 14;

/** Follows the mouse, on whichever side has more room. Touch screens use the legend instead. */
export function MapTooltip({ at: { x, y }, children }: { at: Hover<unknown>; children: ReactNode }) {
  const { innerWidth, innerHeight } = window;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed z-20 w-max max-w-64 border border-foreground bg-background px-3 py-2 text-sm leading-snug text-foreground"
      style={{
        ...(x > innerWidth / 2 ? { right: innerWidth - x + GAP } : { left: x + GAP }),
        ...(y > innerHeight / 2 ? { bottom: innerHeight - y + GAP } : { top: y + GAP }),
      }}
    >
      {children}
    </div>
  );
}

export function TooltipTitle({ children }: { children: ReactNode }) {
  return <p className="font-heading text-lg font-medium leading-tight">{children}</p>;
}

/** Event handlers that keep track of what `find` sees under the mouse. */
export function hoverHandlers<T>(
  find: (e: PointerEvent<SVGSVGElement>) => T | null | undefined,
  onHover: (hover: Hover<T> | null) => void,
) {
  return {
    onPointerMove(e: PointerEvent<SVGSVGElement>) {
      if (e.pointerType !== "mouse") return;
      const item = find(e);
      onHover(item == null ? null : { item, x: e.clientX, y: e.clientY });
    },
    onPointerLeave: () => onHover(null),
  };
}
