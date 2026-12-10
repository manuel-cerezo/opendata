import type { Reservoir } from "@/lib/api/embalses";
import { gaugeMarks } from "@/lib/embalses";

const WIDTH = 300;
const TOP = 10;
const BOTTOM = 390;
const RULER = 62;
const LABEL_GAP = 20;

const yOf = (percent: number) => BOTTOM - (Math.min(100, percent) / 100) * (BOTTOM - TOP);

/** Reservoir level against a staff gauge like the ones painted on dam walls. */
export function DamGauge({ reservoir }: { reservoir: Reservoir }) {
  const marks = gaugeMarks(reservoir);
  const surface = yOf(marks.find((m) => m.current)!.percent);

  // Labels from top to bottom, pushed down when two levels are too close…
  const labels = marks.map((mark) => ({ ...mark, y: yOf(mark.percent), labelY: 0 }));
  labels.forEach((label, i) => {
    const wanted = label.current ? label.y + LABEL_GAP : label.y + 5;
    label.labelY = i === 0 ? wanted : Math.max(wanted, labels[i - 1].labelY + LABEL_GAP);
  });
  // …and then up from the bottom edge, for nearly empty reservoirs.
  for (let i = labels.length - 1, limit = BOTTOM - 6; i >= 0; i--, limit -= LABEL_GAP) {
    labels[i].labelY = Math.min(labels[i].labelY, limit);
  }

  return (
    <svg
      viewBox={`0 0 ${WIDTH} 400`}
      className="mx-auto block w-full max-w-80"
      role="img"
      aria-label={marks.map((m) => `${m.label}: ${Math.round(m.percent)} %`).join(". ")}
    >
      <rect y={TOP} width={WIDTH} height={BOTTOM - TOP} className="fill-dry" />
      <rect y={surface} width={WIDTH} height={BOTTOM - surface} className="fill-water" />

      <rect y={TOP} width={RULER} height={BOTTOM - TOP} fill="#fff" />
      {Array.from({ length: 20 }, (_, i) => i * 5).map((p) => (
        <rect
          key={p}
          x={p % 10 === 0 ? 0 : 22}
          y={yOf(p + 2.5)}
          width={p % 10 === 0 ? 22 : 14}
          height={9.5}
          fill="#151515"
        />
      ))}
      {Array.from({ length: 9 }, (_, i) => (i + 1) * 10).map((p) => (
        <text key={p} x={58} y={yOf(p) + 5} textAnchor="end" fontSize="14" fontWeight="600" fill="#151515">
          {p}
        </text>
      ))}

      {labels.map((m) => {
        const overWater = m.y > surface;
        const labelOnWater = m.labelY - 5 > surface;
        return (
          <g key={m.label}>
            <line
              x1={RULER}
              x2={138}
              y1={m.y}
              y2={m.y}
              className={overWater ? "stroke-white" : "stroke-fg"}
              strokeWidth={m.current ? 3 : 1.5}
              strokeDasharray={m.current ? undefined : "5 4"}
            />
            <line
              x1={138}
              x2={150}
              y1={m.y}
              y2={m.labelY - 5}
              className={overWater || labelOnWater ? "stroke-white" : "stroke-fg"}
            />
            <text
              x={294}
              y={m.labelY}
              textAnchor="end"
              fontSize="13"
              fontWeight={m.current ? 700 : 500}
              className={labelOnWater ? "fill-white" : "fill-fg"}
            >
              {m.label}: {Math.round(m.percent)} %
            </text>
          </g>
        );
      })}
    </svg>
  );
}
