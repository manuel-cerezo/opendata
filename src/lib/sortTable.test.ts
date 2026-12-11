import { describe, expect, it } from "vitest";
import { directionText, nextSort, sortRows } from "./sortTable";

const rows = [
  { name: "Tajo", value: 30 },
  { name: "Ebro", value: null },
  { name: "Ávila", value: 5 },
  { name: "duero", value: 30 },
  { name: "Segura 10", value: 12 },
  { name: "Segura 9", value: null },
];

describe("sortRows", () => {
  it("sorts numbers both ways and keeps the order of ties", () => {
    expect(sortRows(rows, (r) => r.value, "descending").map((r) => r.name)).toEqual([
      "Tajo",
      "duero",
      "Segura 10",
      "Ávila",
      "Ebro",
      "Segura 9",
    ]);
    expect(sortRows(rows, (r) => r.value, "ascending").map((r) => r.name)).toEqual([
      "Ávila",
      "Segura 10",
      "Tajo",
      "duero",
      "Ebro",
      "Segura 9",
    ]);
  });

  it("leaves missing values at the end in either direction", () => {
    for (const direction of ["ascending", "descending"] as const) {
      expect(sortRows(rows, (r) => r.value, direction).slice(-2).map((r) => r.value)).toEqual([null, null]);
    }
  });

  it("sorts names as in Spanish, without minding accents, case or numbers in text", () => {
    expect(sortRows(rows, (r) => r.name, "ascending").map((r) => r.name)).toEqual([
      "Ávila",
      "duero",
      "Ebro",
      "Segura 9",
      "Segura 10",
      "Tajo",
    ]);
  });

  it("does not change the rows it is given", () => {
    const copy = [...rows];
    sortRows(rows, (r) => r.name, "descending");
    expect(rows).toEqual(copy);
  });
});

describe("nextSort", () => {
  it("starts a new column in its first direction and then flips it", () => {
    const first = nextSort(null, "rate", "descending");
    expect(first).toEqual({ column: "rate", direction: "descending" });
    expect(nextSort(first, "rate", "descending")).toEqual({ column: "rate", direction: "ascending" });
    expect(nextSort(first, "name", "ascending")).toEqual({ column: "name", direction: "ascending" });
  });
});

describe("directionText", () => {
  it("speaks of numbers and of names", () => {
    expect(directionText("descending", true)).toBe("de mayor a menor");
    expect(directionText("ascending", false)).toBe("de la A a la Z");
  });
});
