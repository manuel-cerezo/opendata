import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { linkPreviews } from "./linkPreviews";
import { INFLATION, MAX_DESCRIPTION, MAX_TITLE, UNEMPLOYMENT, indicatorsDescription, periodText } from "./pagesSeo";
import { fullTitle } from "./useDocumentMeta";

const readJson = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));

describe("periodText", () => {
  it("says months and quarters as they are said", () => {
    expect(periodText("2026-11")).toBe("noviembre de 2026");
    expect(periodText("2026-Q3")).toBe("el tercer trimestre de 2026");
    expect(periodText("2025")).toBe("2025");
  });
});

describe("indicatorsDescription", () => {
  it("says the last inflation and unemployment, with their dates", () => {
    const data = { [INFLATION]: [["2026-10", 3.2], ["2026-11", 4.1]], [UNEMPLOYMENT]: [["2026-Q3", 10.18], ["2026-Q4", null]] } as never;
    expect(indicatorsDescription(data)).toBe(
      "La inflación fue del 4,1 % en noviembre de 2026, y el paro, del 10,2 % en el tercer trimestre de 2026. Y el PIB, la población y la vivienda, del INE.",
    );
  });

  it("stays around the 150 characters that Google shows", () => {
    expect(indicatorsDescription(readJson("indicadores.json")).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
  });

  it("has a text without data", () => {
    expect(indicatorsDescription(undefined)).toMatch(/series del INE\.$/);
  });
});

describe("fullTitle", () => {
  it("adds the name of the site while it fits", () => {
    expect(fullTitle("Embalses del Tajo hoy: al 52 %")).toBe("Embalses del Tajo hoy: al 52 % | OpenData");
    expect(fullTitle("")).toBe("OpenData | El mapa de los datos abiertos de España");
  });

  it("leaves it out before Google cuts the title", () => {
    const long = "Embalses de las Cuencas Internas de Cataluña hoy: al 78 %";
    expect(fullTitle(long)).toBe(long);
  });

  it("keeps the title of every page under 60 characters", () => {
    for (const { path, title } of linkPreviews(readJson("embalses.json"), readJson("carburantes.json"), readJson("hipotecas.json"), readJson("electricidad.json"), {
      registered: readJson("paro-registrado.json"),
      rates: readJson("paro-provincias.json"),
    }, readJson("trafico.json"), readJson("vivienda.json"), readJson("defunciones.json"), readJson("aceite.json"), readJson("banda-ancha.json"), readJson("incendios.json"), readJson("padron.json"), readJson("criminalidad.json"))) {
      expect(fullTitle(title).length, path).toBeLessThan(MAX_TITLE);
    }
  });
});
