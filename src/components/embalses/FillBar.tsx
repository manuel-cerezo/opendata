/** Water over capacity. Decorative: always goes next to the figure. */
export function FillBar({ percent }: { percent: number }) {
  return (
    <span className="block h-2.5 w-full overflow-hidden rounded-full border border-water-line bg-surface" aria-hidden="true">
      <span className="block h-full bg-water" style={{ width: `${Math.min(100, percent)}%` }} />
    </span>
  );
}
