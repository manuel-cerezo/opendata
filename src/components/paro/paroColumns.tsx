import { Link } from "react-router-dom";
import { PROVINCES } from "@/constants/provinces";
import { FooterCell, type Column } from "@/components/map/SortableTable";
import type { Affiliates, RegisteredUnemployment, UnemploymentMap } from "@/lib/api/paro";
import { formatEuroPeriod } from "@/lib/api/eurostat";
import { paroProvincePath } from "@/lib/paro";
import { compareRate, formatChange, formatPeople, formatPoints, formatRate, registeredFigures } from "@/lib/unemployment";

const LINK = "underline underline-offset-2 hover:text-accent";

export interface ParoRow {
  code: string;
  name: string;
  /** Registered unemployment of the last month, and its changes in a month and in a year, in percent. */
  registered: number | null;
  month: number | null;
  year: number | null;
  /** Rate of the EPA, and its points against the average of Spain. */
  rate: number | null;
  points: number | null;
  /** Affiliates to the Social Security of their last month, and their change in a year, in percent (OD-55). */
  affiliates: number | null;
  affiliatesYear: number | null;
}

/** The provinces with some figure, in the order of PROVINCES. */
export function paroRows(registered: RegisteredUnemployment, rates: UnemploymentMap, affiliates?: Affiliates): ParoRow[] {
  return PROVINCES.filter(({ code }) => code in registered.provinces || code in rates.rates).map(({ code, name }) => {
    const figures = registeredFigures(registered.months, registered.provinces[code]);
    const affiliated = affiliates ? registeredFigures(affiliates.months, affiliates.provinces[code]) : null;
    const rate = rates.rates[code] ?? null;
    return {
      code,
      name,
      registered: figures?.count ?? null,
      month: figures?.monthPercent ?? null,
      year: figures?.yearPercent ?? null,
      rate,
      points: rate === null ? null : rate - rates.spain,
      affiliates: affiliated?.count ?? null,
      affiliatesYear: affiliated?.yearPercent ?? null,
    };
  });
}

const missing = "sin dato";

/**
 * Each province links to its page; `month` is the last one of the registered unemployment, and
 * `affiliatesMonth` that of the affiliates: without it, the table has no columns for them.
 */
export function paroColumns(month: string | null, affiliatesMonth?: string | null): Column<ParoRow>[] {
  const columns: Column<ParoRow>[] = [
    {
      key: "name",
      label: "Provincia",
      value: (p) => p.name,
      render: (p) => (
        <Link to={paroProvincePath(p.name)} className={LINK}>
          {p.name}
        </Link>
      ),
    },
    {
      key: "registered",
      label: month ? `Paro registrado (${formatEuroPeriod(month)})` : "Paro registrado",
      numeric: true,
      value: (p) => p.registered,
      render: (p) => (p.registered === null ? missing : formatPeople(p.registered)),
    },
    { key: "month", label: "En un mes", numeric: true, value: (p) => p.month, render: (p) => (p.month === null ? missing : formatChange(p.month)) },
    { key: "year", label: "En un año", numeric: true, value: (p) => p.year, render: (p) => (p.year === null ? missing : formatChange(p.year)) },
    { key: "rate", label: "Tasa de paro (EPA)", numeric: true, value: (p) => p.rate, render: (p) => (p.rate === null ? missing : `${formatRate(p.rate)} %`) },
    {
      key: "points",
      label: "Frente a la media",
      numeric: true,
      value: (p) => p.points,
      render: (p) => (p.points === null ? missing : <span title={compareRate(p.points)}>{formatPoints(p.points)}</span>),
    },
  ];
  if (affiliatesMonth === undefined) return columns;
  return [
    ...columns,
    {
      key: "affiliates",
      label: affiliatesMonth ? `Afiliados (${formatEuroPeriod(affiliatesMonth)})` : "Afiliados",
      numeric: true,
      value: (p) => p.affiliates,
      render: (p) => (p.affiliates === null ? missing : formatPeople(p.affiliates)),
    },
    {
      key: "affiliatesYear",
      label: "Afiliados en un año",
      numeric: true,
      value: (p) => p.affiliatesYear,
      render: (p) => (p.affiliatesYear === null ? missing : formatChange(p.affiliatesYear)),
    },
  ];
}

/** The row of Spain, under the provinces; with the affiliates when the table has their columns. */
export function ParoFooter({ registered, rates, affiliates }: { registered: RegisteredUnemployment; rates: UnemploymentMap; affiliates?: Affiliates }) {
  const spain = registeredFigures(registered.months, registered.spain);
  const affiliated = affiliates ? registeredFigures(affiliates.months, affiliates.spain) : null;
  return (
    <tr>
      <FooterCell first>España</FooterCell>
      <FooterCell numeric>{spain ? formatPeople(spain.count) : ""}</FooterCell>
      <FooterCell numeric>{spain ? formatChange(spain.monthPercent) : ""}</FooterCell>
      <FooterCell numeric>{spain ? formatChange(spain.yearPercent) : ""}</FooterCell>
      <FooterCell numeric>{formatRate(rates.spain)} %</FooterCell>
      <FooterCell />
      {affiliates && (
        <>
          <FooterCell numeric>{affiliated ? formatPeople(affiliated.count) : ""}</FooterCell>
          <FooterCell numeric>{affiliated ? formatChange(affiliated.yearPercent) : ""}</FooterCell>
        </>
      )}
    </tr>
  );
}
