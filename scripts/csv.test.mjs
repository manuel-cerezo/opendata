import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "./csv.mjs";

describe("csvCell", () => {
  it("escribe los números con coma decimal y sin separador de miles", () => {
    expect(csvCell(51.3)).toBe("51,3");
    expect(csvCell(-806)).toBe("-806");
    expect(csvCell(12345.6)).toBe("12345,6");
  });
  it("deja vacío lo que falta", () => {
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(Number.NaN)).toBe("");
  });
  it("pone comillas solo cuando hace falta", () => {
    expect(csvCell("Miño-Sil")).toBe("Miño-Sil");
    expect(csvCell("Agrio (Aznalcóllar)")).toBe("Agrio (Aznalcóllar)");
    expect(csvCell("A; B")).toBe('"A; B"');
    expect(csvCell('El "Grande"')).toBe('"El ""Grande"""');
    expect(csvCell("dos\nlíneas")).toBe('"dos\nlíneas"');
    expect(csvCell(" espacio")).toBe('" espacio"');
  });
  it("no toca las comas del texto: el separador es el punto y coma", () => {
    expect(csvCell("Atazar, El")).toBe("Atazar, El");
  });
});

describe("toCsv", () => {
  const csv = toCsv(
    [
      { header: "Nombre", value: (r) => r.name },
      { header: "Agua (hm³)", value: (r) => r.water },
    ],
    [{ name: "Uno", water: 1.5 }, { name: "Dos; tres", water: null }],
  );
  it("empieza con BOM para que Excel lea bien las tildes", () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
  });
  it("separa con punto y coma, en el orden de las columnas, y acaba cada línea en CRLF", () => {
    expect(csv.slice(1)).toBe('Nombre;Agua (hm³)\r\nUno;1,5\r\n"Dos; tres";\r\n');
  });
});
