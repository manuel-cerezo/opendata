import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { SortableTable, type Column } from "./SortableTable";

interface Row {
  name: string;
  flow: number | null;
}

const columns: Column<Row>[] = [
  { key: "name", label: "Estación", value: (r) => r.name },
  { key: "flow", label: "Caudal", numeric: true, value: (r) => r.flow, render: (r) => (r.flow === null ? "sin dato" : `${r.flow} m³/s`) },
];

const rows: Row[] = [
  { name: "Zaragoza", flow: 300 },
  { name: "Alcalá", flow: null },
  { name: "Écija", flow: 40 },
];

function renderTable() {
  render(<SortableTable caption="Caudal de los ríos. Fuente: MITECO." columns={columns} rows={rows} rowKey={(r) => r.name} initialSort={{ column: "flow", direction: "descending" }} />);
  return screen.getByRole("table", { name: /Caudal de los ríos/ });
}

const rowNames = (table: HTMLElement) =>
  within(table)
    .getAllByRole("rowheader")
    .map((cell) => cell.textContent);

describe("SortableTable", () => {
  it("is named by its caption and starts in the order given", () => {
    const table = renderTable();
    expect(rowNames(table)).toEqual(["Zaragoza", "Écija", "Alcalá"]);
    expect(within(table).getByRole("columnheader", { name: /Caudal/ })).toHaveAttribute("aria-sort", "descending");
    expect(within(table).getByRole("columnheader", { name: /Estación/ })).not.toHaveAttribute("aria-sort");
    expect(within(table).getByRole("cell", { name: "sin dato" })).toBeInTheDocument();
  });

  it("sorts with the buttons of the headers and says so", () => {
    const table = renderTable();
    fireEvent.click(within(table).getByRole("button", { name: /Estación/ }));
    expect(rowNames(table)).toEqual(["Alcalá", "Écija", "Zaragoza"]);
    expect(within(table).getByRole("columnheader", { name: /Estación/ })).toHaveAttribute("aria-sort", "ascending");
    expect(within(table).getByRole("columnheader", { name: /Caudal/ })).not.toHaveAttribute("aria-sort");
    expect(screen.getByText("Ordenada por estación, de la A a la Z.")).toBeInTheDocument();

    fireEvent.click(within(table).getByRole("button", { name: /Estación/ }));
    expect(rowNames(table)).toEqual(["Zaragoza", "Écija", "Alcalá"]);
    expect(within(table).getByRole("columnheader", { name: /Estación/ })).toHaveAttribute("aria-sort", "descending");
  });

  it("keeps the stations without data last, also from the smallest", () => {
    const table = renderTable();
    fireEvent.click(within(table).getByRole("button", { name: /Caudal/ }));
    expect(rowNames(table)).toEqual(["Écija", "Zaragoza", "Alcalá"]);
    expect(screen.getByText("Ordenada por caudal, de menor a mayor.")).toBeInTheDocument();
  });
});
