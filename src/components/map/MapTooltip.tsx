import { useLayoutEffect, useRef, type PointerEvent, type ReactNode } from "react";
import { placeDatatip } from "@manuel-cerezo/savia/datatip";

/** Something under the mouse, and where the mouse is (in the window). */
export interface Hover<T> {
  item: T;
  x: number;
  y: number;
}

/**
 * Savia's data tooltip (sv-datatip), next to the mouse: placeDatatip puts it on
 * the side with room, inside the window. Touch screens use the legend instead.
 */
export function MapTooltip({ at: { x, y }, children }: { at: Hover<unknown>; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  // Before the paint, so that it never shows in the corner of the window.
  useLayoutEffect(() => {
    if (ref.current) placeDatatip(ref.current, { x, y }, { gap: 14 });
  }, [x, y, children]);
  return (
    <div ref={ref} aria-hidden="true" className="sv-datatip sv-datatip--float">
      {children}
    </div>
  );
}

export function TooltipTitle({ children }: { children: ReactNode }) {
  return <p className="sv-datatip__title">{children}</p>;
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
