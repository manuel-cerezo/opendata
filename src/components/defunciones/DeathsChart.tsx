import { useMemo, type ReactNode } from "react";
import type { EChartsCoreOption } from "echarts/core";
import EChart from "@/components/charts/EChart";
import { FONT, baseTooltip, chartTheme } from "@/components/charts/options";
import { formatDeaths, referenceText, weekRangeText, type DeathWeek } from "@/lib/defunciones";
import { useTheme } from "@/lib/useTheme";

const monthFmt = new Intl.DateTimeFormat("es-ES", { month: "short", timeZone: "UTC" });

const DEATHS = "Defunciones";
const UNSETTLED = "Semanas aún incompletas";
const MEAN = "Media de otros años";
const RANGE = "Del año con menos al año con más";

/** The axis lines show through it. */
const BAND_OPACITY = 0.28;

/**
 * The deaths of each week over what happened on the same dates of other years. Each series has
 * its own mark, not only its colour: a thick line, a dotted one with hollow dots for the weeks
 * still incomplete, a dashed one for the average and a band for the range. The axis starts at
 * zero, so that the ups and downs keep their real size.
 */
export default function DeathsChart({ weeks, label }: { weeks: DeathWeek[]; label: string }) {
  const { theme } = useTheme();

  const option = useMemo((): EChartsCoreOption => {
    const t = chartTheme();
    const dates = weeks.map((w) => new Date(`${w.start}T00:00:00Z`));
    // A label on the first week of each month, with the year below it on the first one and in January.
    const labels = dates.map((d, i) =>
      i === 0 || d.getUTCMonth() !== dates[i - 1].getUTCMonth()
        ? `${monthFmt.format(d).replace(".", "")}${i === 0 || d.getUTCMonth() === 0 ? `\n${d.getUTCFullYear()}` : ""}`
        : "",
    );
    const firstUnsettled = weeks.findIndex((w) => !w.settled);
    const line = { type: "line", showSymbol: false, connectNulls: false, smooth: false };
    return {
      grid: { left: 8, right: 16, top: 16, bottom: 8, containLabel: true, show: true, backgroundColor: t.land, borderColor: t.frame },
      tooltip: {
        trigger: "axis",
        ...baseTooltip(t),
        formatter: (params: unknown) => {
          const week = weeks[(params as { dataIndex: number }[])[0].dataIndex];
          const { deaths, usual, settled } = week;
          return [
            `Semana ${weekRangeText(week)}`,
            deaths == null ? "Sin dato" : `Defunciones: <strong>${formatDeaths(deaths)}</strong>${settled ? "" : " (aún incompletas)"}`,
            ...(usual
              ? [
                  `Media de otros años: <strong>${formatDeaths(usual.mean)}</strong>`,
                  `De ${formatDeaths(usual.min)} a ${formatDeaths(usual.max)}`,
                  `<span style="color:${t.text}">Mismas fechas de ${referenceText(week.code)}</span>`,
                ]
              : []),
          ].join("<br/>");
        },
        // The list of years is long for a phone.
        confine: true,
      },
      xAxis: {
        type: "category",
        boundaryGap: false,
        data: labels,
        axisLabel: { color: t.text, fontFamily: FONT, interval: (i: number) => labels[i] !== "", hideOverlap: true },
        axisLine: { lineStyle: { color: t.axis } },
        axisTick: { show: false },
      },
      yAxis: {
        type: "value",
        min: 0,
        minInterval: 1,
        axisLabel: { color: t.text, fontFamily: FONT, formatter: (v: number) => formatDeaths(v) },
        splitLine: { lineStyle: { color: t.split } },
      },
      series: [
        // The band: an invisible line at the lowest year and, on top of it, the height up to the highest.
        { ...line, name: "Mínimo", stack: "range", silent: true, data: weeks.map((w) => w.usual?.min ?? null), lineStyle: { opacity: 0 }, itemStyle: { opacity: 0 } },
        {
          ...line,
          name: RANGE,
          stack: "range",
          silent: true,
          data: weeks.map((w) => (w.usual ? w.usual.max - w.usual.min : null)),
          lineStyle: { opacity: 0 },
          itemStyle: { color: t.text, opacity: BAND_OPACITY },
          areaStyle: { color: t.text, opacity: BAND_OPACITY },
        },
        {
          ...line,
          name: MEAN,
          data: weeks.map((w) => w.usual?.mean ?? null),
          lineStyle: { color: t.text, width: 1.5, type: "dashed" },
          itemStyle: { color: t.text },
        },
        {
          ...line,
          name: DEATHS,
          data: weeks.map((w) => (w.settled ? w.deaths : null)),
          lineStyle: { color: t.series[1], width: 2.5 },
          itemStyle: { color: t.series[1] },
        },
        {
          ...line,
          name: UNSETTLED,
          showSymbol: true,
          // On a phone too, where ECharts would leave some out.
          showAllSymbol: true,
          symbol: "emptyCircle",
          symbolSize: 7,
          // From the last settled week, so that the line isn't cut; without a dot on it.
          data: weeks.map((w, i) =>
            firstUnsettled >= 0 && i === firstUnsettled - 1 ? { value: w.deaths, symbol: "none" } : w.settled ? null : w.deaths,
          ),
          lineStyle: { color: t.series[1], width: 2, type: "dotted" },
          itemStyle: { color: t.series[1] },
        },
      ],
    };
  }, [weeks, theme]);

  return (
    <>
      <Legend unsettled={weeks.some((w) => !w.settled)} />
      <EChart option={option} height={360} ariaLabel={label} />
    </>
  );
}

/** In HTML, not in the canvas: on a phone it wraps into lines, and each entry shows its mark. */
function Legend({ unsettled }: { unsettled: boolean }) {
  return (
    <ul className="mb-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
      <Entry name={DEATHS}>
        <line x1="0" y1="6" x2="24" y2="6" stroke="var(--sv-chart-1)" strokeWidth="2.5" />
      </Entry>
      {unsettled && (
        <Entry name={UNSETTLED}>
          <line x1="0" y1="6" x2="24" y2="6" stroke="var(--sv-chart-1)" strokeWidth="2" strokeDasharray="2 2" />
          <circle cx="12" cy="6" r="3" fill="var(--sv-background)" stroke="var(--sv-chart-1)" strokeWidth="2" />
        </Entry>
      )}
      <Entry name={MEAN}>
        <line x1="0" y1="6" x2="24" y2="6" stroke="var(--sv-muted)" strokeWidth="1.5" strokeDasharray="5 3" />
      </Entry>
      <Entry name={RANGE}>
        <rect width="24" height="12" fill="var(--sv-muted)" opacity={BAND_OPACITY} />
      </Entry>
    </ul>
  );
}

function Entry({ name, children }: { name: string; children: ReactNode }) {
  return (
    <li className="flex items-center gap-2">
      <svg width="24" height="12" className="shrink-0" aria-hidden="true">
        {children}
      </svg>
      {name}
    </li>
  );
}
