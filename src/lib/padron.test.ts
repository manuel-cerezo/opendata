import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Padron, PadronIndex, PadronProvince } from "./api/padron";
import {
  changeSince,
  formatPopulation,
  mergedInto,
  municipalityDescription,
  municipalityPath,
  municipalityRows,
  municipalityTitle,
  padronDescription,
  padronFigures,
  padronProvinceDescription,
  padronProvincePath,
  padronProvinces,
  padronProvinceTitle,
  padronTitle,
  peopleText,
  provinceBySlug,
  provinceOf,
  provinceSexes,
  searchEntries,
  searchMunicipalities,
  sexFigures,
} from "./padron";
import { MAX_DESCRIPTION, MAX_TITLE } from "./pagesSeo";

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));
const data = read("padron.json") as Padron;
const pontevedra = read("padron/36.json") as PadronProvince;
const entries = searchEntries(read("padron/municipios.json") as PadronIndex);
const names = (text: string) => searchMunicipalities(entries, text).map((m) => m.name);

describe("searchMunicipalities", () => {
  it("ignores accents, capitals and hyphens", () => {
    expect(names("CÁDIZ")[0]).toBe("Cádiz");
    expect(names("cadiz")[0]).toBe("Cádiz");
    expect(names("logrono")[0]).toBe("Logroño");
    expect(names("vitoria gasteiz")).toEqual(["Vitoria-Gasteiz"]);
    expect(names("  alcala   de hen ")).toEqual(["Alcalá de Henares"]);
  });

  it("finds a name with its article, without it or with the one in Spanish", () => {
    for (const text of ["a coruña", "coruña", "la coruña", "Coruña, A"]) expect(names(text)[0], text).toBe("A Coruña");
    expect(names("hospitalet de ll")).toEqual(["L'Hospitalet de Llobregat"]);
    expect(names("l'hospitalet de ll")).toEqual(["L'Hospitalet de Llobregat"]);
  });

  it("finds the bilingual ones by any of their names, and some by the one the INE doesn't use", () => {
    expect(names("san sebastian")[0]).toBe("Donostia/San Sebastián");
    expect(names("donostia")[0]).toBe("Donostia/San Sebastián");
    expect(names("elche")[0]).toBe("Elx/Elche");
    expect(names("villajoyosa")).toEqual(["La Vila Joiosa/Villajoyosa"]);
    expect(names("gerona")[0]).toBe("Girona");
    expect(names("ibiza")[0]).toBe("Eivissa");
  });

  it("puts the whole name first, then its start and then the rest, the largest before", () => {
    expect(names("palma")[0]).toBe("Palma");
    expect(names("palma").slice(0, 3)).toEqual(["Palma", "Las Palmas de Gran Canaria", "Palma del Río"]);
    expect(names("madrid")[0]).toBe("Madrid");
    // Two with the same name, each in its province.
    const mieres = searchMunicipalities(entries, "mieres");
    expect(mieres.map((m) => provinceOf(m.code)!.name)).toEqual(["Asturias", "Girona"]);
  });

  it("asks for two letters, and finds nothing where there is nothing", () => {
    for (const text of ["", " ", "a", "¿?", "xyzw"]) expect(names(text), text).toEqual([]);
  });

  it("knows the name of the ones in its list of other names", () => {
    for (const [text, name] of [["mahon", "Maó"], ["palma de mallorca", "Palma"], ["tarrasa", "Terrassa"], ["villarreal", "Vila-real"], ["figueras", "Figueres"], ["fuenterrabia", "Hondarribia"], ["lerida", "Lleida"], ["orense", "Ourense"], ["sangenjo", "Sanxenxo"]]) {
      expect(names(text), text).toContain(name);
    }
  });
});

describe("padronFigures", () => {
  const years = [1996, 1998, 1999, 2000];

  it("gives the changes and the peak", () => {
    expect(padronFigures(years, [100, 130, 120, 90])).toEqual({
      year: 2000, population: 90, yearChange: -30, yearPercent: -25, since: 1996, sincePercent: expect.closeTo(-10), peak: { year: 1998, population: 130 },
    });
  });

  it("never takes a gap for a zero, nor 1996 for the year before 1998", () => {
    expect(padronFigures(years, [null, null, null, 90])).toMatchObject({ yearChange: null, yearPercent: null, since: 2000, sincePercent: null });
    expect(padronFigures(years, [100, 120, null, null])).toMatchObject({ year: 1998, population: 120, yearChange: null, yearPercent: null });
    expect(padronFigures(years, [null, null, null, null])).toBeNull();
    expect(changeSince(years, [100, 130, 120, 90], 3)).toBeNull();
    expect(changeSince(years, [null, 130, 120, 90], 4)).toBeNull();
  });
});

describe("sexFigures", () => {
  it("gives the men and women with their share", () => {
    expect(sexFigures(200, [80, 120])).toEqual({ men: 80, women: 120, menPercent: expect.closeTo(40), womenPercent: expect.closeTo(60) });
    // A real zero is a figure.
    expect(sexFigures(4, [4, 0])).toMatchObject({ women: 0, womenPercent: 0 });
  });

  it("gives nothing without a figure, and no share when they don't add up", () => {
    expect(sexFigures(200, null)).toBeNull();
    expect(sexFigures(null, [80, 120])).toBeNull();
    expect(sexFigures(200, [80, 119])).toEqual({ men: 80, women: 119, menPercent: null, womenPercent: null });
  });
});

describe("provinceSexes", () => {
  it("adds up the municipalities that exist, and says nothing if one has no figure", () => {
    const years = [2025, 2026];
    const gone: [string, (number | null)[], null] = ["C", [3, null], null];
    expect(provinceSexes({ years, municipalities: { "1": ["A", [5, 6], [2, 4]], "2": ["B", [1, 2], [1, 1]], "3": gone } })).toEqual([3, 5]);
    expect(provinceSexes({ years, municipalities: { "1": ["A", [5, 6], [2, 4]], "2": ["B", [1, 2], null] } })).toBeNull();
    const [men, women] = provinceSexes(pontevedra)!;
    expect(men + women).toBe(data.provinces["36"].population.at(-1));
  });
});

describe("municipalityRows", () => {
  it("leaves out those that no longer exist, which say where they count now", () => {
    const rows = municipalityRows(pontevedra);
    expect(rows).toHaveLength(data.provinces["36"].municipalities);
    expect(rows[0].name).toBe("Vigo");
    expect(rows.map((m) => m.name)).not.toContain("Cotobade");
    expect(pontevedra.municipalities[mergedInto("36012")!][0]).toBe("Cerdedo-Cotobade");
    // Created in 2017: no figure of ten years before until 2027.
    expect(changeSince([2016, 2025, 2026], [null, 5, 6], 10)).toBeNull();
  });

  it("knows where every municipality that has disappeared counts", () => {
    const gone = entries.filter((m) => m.population === null);
    for (const { code, name } of gone) expect(mergedInto(code), name).toBeTruthy();
  });
});

describe("texts", () => {
  it("round Spain and the provinces, not the municipalities", () => {
    expect(peopleText(49_571_175)).toBe("49,57 millones de personas");
    expect(peopleText(344_734)).toBe("344.700 personas");
    expect(peopleText(83_617)).toBe("83.617 personas");
    expect(formatPopulation(3_506_730)).toBe("3.506.730");
  });

  it("fit in the results of Google, for Spain and the 52 provinces", () => {
    const provinces = padronProvinces(data);
    expect(provinces).toHaveLength(52);
    const texts = [
      [padronTitle(data), padronDescription(data)],
      ...provinces.map((p) => [padronProvinceTitle(p.name, p, data.years.at(-1)!), padronProvinceDescription(p.name, p, data.years)]),
    ];
    for (const [title, description] of texts) {
      expect(title.length, title).toBeLessThan(MAX_TITLE);
      expect(description.length, description).toBeLessThanOrEqual(MAX_DESCRIPTION);
      expect(description).not.toMatch(/undefined|NaN|null/);
    }
    expect(new Set(texts.map(([title]) => title)).size).toBe(53);
  });

  it("and for every municipality of a province", () => {
    for (const [name, population] of Object.values(pontevedra.municipalities)) {
      const figures = padronFigures(pontevedra.years, population)!;
      expect(municipalityTitle(name, figures).length).toBeLessThan(MAX_TITLE);
      expect(municipalityDescription(name, "Pontevedra", figures).length).toBeLessThanOrEqual(MAX_DESCRIPTION);
    }
  });
});

describe("addresses", () => {
  it("use the code of the municipality and the slug of the other pages of the province", () => {
    expect(municipalityPath("15030")).toBe("/padron?m=15030");
    expect(padronProvincePath("A Coruña")).toBe("/padron/a-coruna");
    expect(provinceBySlug("a-coruna")?.code).toBe("15");
    expect(provinceBySlug("atlantida")).toBeUndefined();
    expect(provinceBySlug(undefined)).toBeUndefined();
  });
});
