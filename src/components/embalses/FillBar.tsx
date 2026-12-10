/** Water (blue) over capacity (dry ground). Decorative: always goes next to the figure. */
export function FillBar({ percent }: { percent: number }) {
  return (
    <span className="block h-2.5 w-full bg-dry" aria-hidden="true">
      <span className="block h-full bg-water" style={{ width: `${Math.min(100, percent)}%` }} />
    </span>
  );
}
