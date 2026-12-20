import type { ReactNode, SVGProps } from "react";
import { MapViewport } from "@/components/map/MapViewport";
import { project } from "@/lib/spainMap";

// Pieces shared by the layers of the map on the home page.

export interface LayerProps {
  selected: string | null;
  onSelect: (id: string | null) => void;
}

/**
 * Under the map on phones, always as tall, so that the map keeps its size from one
 * layer to another; otherwise, over the ocean, scrolling rather than covering the layer buttons.
 */
export function Legend({ children }: { children: ReactNode }) {
  return (
    <div
      aria-live="polite"
      className="h-[40dvh] min-h-44 overflow-y-auto border-y border-foreground bg-background p-4 leading-snug md:absolute md:left-5 md:top-5 md:z-10 md:h-auto md:max-h-[calc(100%-24.5rem)] md:min-h-60 md:w-60 md:border"
    >
      {children}
    </div>
  );
}

export function LegendTitle({ children }: { children: ReactNode }) {
  return <h1 className="mb-2 text-[28px] leading-[1.06] text-foreground">{children}</h1>;
}

export function BackToSpain({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="mt-2 mr-5 font-semibold text-accent underline underline-offset-3">
      Volver a España
    </button>
  );
}

export function SpainMap({ label, children, onInteractionStart, ...events }: SVGProps<SVGSVGElement> & { label: string; onInteractionStart: () => void }) {
  return (
    <MapViewport label={label} onInteractionStart={onInteractionStart} {...events}>
      {children}
      <Graticule />
    </MapViewport>
  );
}

/** Meridians and parallels every two degrees, beyond the edges for wide screens. */
function Graticule() {
  const meridians = Array.from({ length: 22 }, (_, i) => project({ lon: -28 + i * 2, lat: 0 }).x);
  const parallels = Array.from({ length: 12 }, (_, i) => project({ lon: 0, lat: 28 + i * 2 }).y);
  const d = [
    ...meridians.map((x) => `M${x.toFixed(1)} -400V900`),
    ...parallels.map((y) => `M-600 ${y.toFixed(1)}H1400`),
  ].join("");
  return <path d={d} className="pointer-events-none fill-none stroke-foreground" strokeOpacity={0.12} strokeWidth={0.6} />;
}

export function Waiting({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error) return <p className="text-muted">Cargando el mapa…</p>;
  return (
    <div role="alert">
      <p>{error}</p>
      <button onClick={onRetry} className="mt-2 font-semibold text-accent underline underline-offset-3">
        Reintentar
      </button>
    </div>
  );
}
