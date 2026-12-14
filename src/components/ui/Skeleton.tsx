import type { CSSProperties, ReactNode } from "react";

/**
 * Placeholders with the shape of what is on its way, so that nothing moves
 * when the data arrives. They pulse gently, unless the visitor asks for less
 * motion. Wrap them in `Loading`, which tells screen readers what is coming.
 */

const TONE = "bg-border/60 motion-safe:animate-pulse";

/** Marks a block as loading: screen readers hear `label`, not the shapes. */
export function Loading({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <div aria-busy="true">
      <span role="status" className="sr-only">
        {label}
      </span>
      <div aria-hidden="true" className={className}>
        {children}
      </div>
    </div>
  );
}

/**
 * One line of text, as tall as a line of the text around it: give it the same
 * font size and line height as the text it stands for.
 */
export function SkeletonLine({ width = "100%", className = "" }: { width?: string; className?: string }) {
  return (
    <span className={`flex h-[1lh] items-center ${className}`}>
      <span className={`h-[0.7em] max-w-full ${TONE}`} style={{ width }} />
    </span>
  );
}

/** A box of any size, such as a chart or a button. */
export function SkeletonBox({ className = "", style }: { className?: string; style?: CSSProperties }) {
  return <span className={`block ${TONE} ${className}`} style={style} />;
}

/**
 * A shape with the exact size of some text in its box, such as a badge or a
 * button: the text takes its room but is not seen.
 */
export function SkeletonPill({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <span aria-hidden="true" className={`select-none text-transparent ${TONE} ${className}`}>
      {children}
    </span>
  );
}

/** The place of a `DatasetCard`: same box, title, two lines of description, badges and date. */
export function SkeletonCard({ index = 0 }: { index?: number }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5">
      <SkeletonLine className="text-lg leading-snug" width={SKELETON_WIDTHS[index % SKELETON_WIDTHS.length]} />
      <div className="mt-1.5 text-sm leading-relaxed">
        <SkeletonLine />
        <SkeletonLine width="58%" />
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {["Sector público", "CSV", "JSON"].map((text) => (
          <SkeletonPill key={text} className="inline-flex border border-transparent px-2.5 py-0.5 text-xs font-medium">
            {text}
          </SkeletonPill>
        ))}
      </div>
      <SkeletonLine className="mt-3 text-xs" width="14rem" />
    </div>
  );
}

/** The place of a chart, with its final height. */
export function SkeletonChart({ height = 360, label = "Cargando el gráfico…" }: { height?: number; label?: string }) {
  return (
    <Loading label={label}>
      <SkeletonBox className="bg-border/40" style={{ height }} />
    </Loading>
  );
}

/** Widths that look like real titles, repeated in order. */
export const SKELETON_WIDTHS = ["82%", "64%", "91%", "56%", "74%", "68%"];
