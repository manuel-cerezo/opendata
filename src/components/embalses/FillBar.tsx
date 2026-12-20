/**
 * Water over capacity: Savia's progress bar (sv-progress), in the blue of the
 * water on the map, with its public API (--sv-progress-fill, --sv-progress-height).
 * Decorative: always goes next to the figure.
 */
export function FillBar({ percent }: { percent: number }) {
  return (
    <progress
      className="sv-progress [--sv-progress-fill:var(--color-water)] [--sv-progress-height:var(--sv-space-1-5)]"
      value={Math.min(100, Math.max(0, percent))}
      max={100}
      aria-hidden="true"
    />
  );
}
