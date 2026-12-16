import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Reservoir, ReservoirSnapshot } from "./api/embalses";
import { basinChanges, groupByBasin } from "./embalses";
import {
  basinDescription,
  basinSubject,
  basinTitle,
  pantanoNames,
  provinceText,
  reservoirDatasetName,
  reservoirDescription,
  reservoirLabel,
  reservoirSubject,
  reservoirTitle,
  spainDescription,
  spainTitle,
} from "./embalsesSeo";

const snapshot: ReservoirSnapshot = JSON.parse(readFileSync("public/data/embalses.json", "utf8"));
const { date, totals } = snapshot;
const bySlug = (slug: string) => snapshot.reservoirs.find((r) => r.slug === slug)!;
const alcantara = bySlug("alcantara");
const tajo = groupByBasin(snapshot.reservoirs).find((b) => b.name === "Tajo")!;
/** A made-up reservoir, for the cases that the bulletin may not have today. */
const fake = (name: string, slug = "inventado", water = 50, capacity = 100): Reservoir => ({
  ...alcantara,
  name,
  slug,
  water,
  capacity,
});

describe("titles", () => {
  it("start with what is searched: embalse, nivel, pantano, hoy and the figure", () => {
    expect(spainTitle(totals)).toBe("Embalses y pantanos de España: nivel hoy, al 57 %");
    expect(basinTitle("Tajo", tajo)).toBe("Cuenca del Tajo: nivel de los embalses hoy, al 52 %");
    expect(reservoirTitle(alcantara)).toBe("Embalse de Alcántara: nivel del pantano hoy, al 45 %");
    expect(reservoirTitle(fake("Charco Redondo", "charco-redondo", 45, 82))).toBe(
      "Embalse de Charco Redondo: nivel del pantano hoy, al 55 %",
    );
  });

  it("leave alone the names that don't admit «Embalse de»", () => {
    expect(reservoirTitle(fake("Sistema Capdella", "sistema-capdella"))).toBe(
      "Sistema Capdella: nivel de los embalses hoy, al 50 %",
    );
    expect(reservoirTitle(fake("Guadalhorce-Guadalteba", "guadalhorce-guadalteba", 120, 160))).toBe(
      "Guadalhorce-Guadalteba: nivel de los embalses hoy, al 75 %",
    );
    expect(reservoirDatasetName(fake("Sistema Capdella"))).toBe("Nivel de Sistema Capdella");
    expect(reservoirDatasetName(fake("Guadalhorce-Guadalteba"))).toBe("Nivel de Guadalhorce-Guadalteba");
  });

  it("don't repeat «Embalse» in names that already carry it", () => {
    expect(reservoirLabel(fake("Embalse de Val"))).toBe("Embalse de Val");
    expect(reservoirDatasetName(fake("Embalse de Val"))).toBe("Nivel de Embalse de Val");
    expect(pantanoNames(fake("Embalse de Val"))).toBeNull();
  });

  it("write in full the names that the bulletin abbreviates or inverts", () => {
    expect(reservoirLabel(bySlug("loteta-la"))).toBe("Embalse de La Loteta");
    expect(reservoirLabel(bySlug("sta-uxia"))).toBe("Embalse de Santa Uxía");
    expect(reservoirLabel(bySlug("ebro"))).toBe("Embalse del Ebro");
    expect(reservoirLabel(bySlug("porma-juan-benet"))).toBe("Embalse del Porma");
    expect(reservoirDatasetName(bySlug("ebro"))).toBe("Nivel del embalse del Ebro");
  });

  it("get shorter with the longest names, before Google cuts them", () => {
    expect(basinTitle("Cuencas Internas de Cataluña", { water: 50, capacity: 100 })).toBe(
      "Cuencas Internas de Cataluña: embalses hoy, al 50 %",
    );
    expect(reservoirTitle(bySlug("san-rafael-de-navallana"))).toMatch(/^Embalse de San Rafael de Navallana: nivel hoy, al \d+ %$/);
  });

  it("stay under the 60 characters that Google shows", () => {
    expect(spainTitle(totals).length).toBeLessThan(60);
    for (const basin of groupByBasin(snapshot.reservoirs)) {
      expect(basinTitle(basin.name, basin).length, basin.name).toBeLessThan(60);
    }
    for (const reservoir of snapshot.reservoirs) {
      expect(reservoirTitle(reservoir).length, reservoir.name).toBeLessThan(60);
    }
  });

  it("say «pantano» in most reservoirs", () => {
    const withPantano = snapshot.reservoirs.filter((r) => reservoirTitle(r).includes("pantano"));
    expect(withPantano.length / snapshot.reservoirs.length).toBeGreaterThan(0.85);
  });
});

describe("basinSubject", () => {
  it("says «cuenca» once", () => {
    expect(basinSubject("Ebro")).toBe("Cuenca del Ebro");
    expect(basinSubject("Galicia Costa")).toBe("Cuenca de Galicia Costa");
    expect(basinSubject("Cuenca Mediterránea Andaluza")).toBe("Cuenca Mediterránea Andaluza");
    expect(basinSubject("Cuencas Internas de Cataluña")).toBe("Cuencas Internas de Cataluña");
  });
});

describe("descriptions", () => {
  it("say the figure in %, the date of the bulletin and the week's change", () => {
    expect(spainDescription({ date, totals })).toBe(
      "Embalses y pantanos de España al 57 %: guardaban 31.984 de 56.049 hm³ el 8 de diciembre de 2026, 806 hm³ menos que la semana anterior.",
    );
    expect(reservoirDescription(alcantara, date)).toBe(
      "El pantano de Alcántara (José María de Oriol, en Cáceres) estaba al 45 % el 8 de diciembre de 2026: 1.418 de 3.160 hm³, 370 hm³ menos que la semana anterior.",
    );
    expect(basinDescription({ ...tajo, ...basinChanges(tajo), date })).toBe(
      "Los embalses y pantanos de la cuenca del Tajo estaban al 52 % el 8 de diciembre de 2026: 5.776 de 11.056 hm³, 472 hm³ menos que la semana anterior.",
    );
  });

  it("name the province and the other names of the reservoir", () => {
    expect(reservoirDescription(bySlug("mequinenza"), date)).toMatch(/^El pantano de Mequinenza \(Mar de Aragón, en Huesca y Zaragoza\) estaba al \d+ %/);
    expect(reservoirDescription(bySlug("charco-redondo"), date)).toMatch(/^El pantano de Charco Redondo \(Cádiz\) estaba al \d+ %/);
  });

  it("fall back to last year when the week has no data", () => {
    const withoutWeek = { ...alcantara, weekChange: null };
    expect(reservoirDescription(withoutWeek, date)).toContain("371 hm³ menos que hace un año");
  });

  it("survive a basin without comparable data", () => {
    const empty = { name: "Tajo", water: 100, capacity: 200, week: null, year: null, date };
    expect(basinDescription(empty)).toBe(
      "Los embalses y pantanos de la cuenca del Tajo estaban al 50 % el 8 de diciembre de 2026: 100 de 200 hm³. Nivel de cada embalse.",
    );
  });

  it("stay within the 160 characters that Google shows", () => {
    expect(spainDescription({ date, totals }).length).toBeLessThanOrEqual(160);
    for (const basin of groupByBasin(snapshot.reservoirs)) {
      const description = basinDescription({ ...basin, ...basinChanges(basin), date });
      expect(description.length, basin.name).toBeLessThanOrEqual(160);
      expect(description, basin.name).toContain(" %");
    }
    for (const reservoir of snapshot.reservoirs) {
      const description = reservoirDescription(reservoir, date);
      expect(description.length, reservoir.name).toBeLessThanOrEqual(160);
      expect(description, reservoir.name).toContain("8 de diciembre de 2026");
      expect(description, reservoir.name).toContain(" %");
    }
  });

  it("speak of «pantano» where the name allows it", () => {
    expect(reservoirDescription(alcantara, date)).toContain("pantano");
    const system = snapshot.reservoirs.find((r) => r.name.startsWith("Sistema"))!;
    expect(reservoirDescription(system, date)).not.toContain("pantano");
  });
});

describe("the text of the page", () => {
  it("starts the sentence with the reservoir", () => {
    expect(reservoirSubject(alcantara)).toBe("El embalse de Alcántara");
    expect(reservoirSubject(bySlug("ebro"))).toBe("El embalse del Ebro");
    expect(reservoirSubject(fake("Sistema Capdella", "sistema-capdella"))).toBe("Sistema Capdella");
  });

  it("gives the other names people search for", () => {
    expect(pantanoNames(bySlug("charco-redondo"))).toBe("pantano de Charco Redondo");
    expect(pantanoNames(bySlug("castro-de-las-cogotas"))).toBe("pantano de Castro de las Cogotas o Las Cogotas");
    expect(pantanoNames(bySlug("tremp-o-talarn"))).toBe("pantano de Talarn, Sant Antoni o Tremp");
    expect(pantanoNames(fake("Sistema Capdella", "sistema-capdella"))).toBeNull();
  });

  it("says in which province it is", () => {
    expect(provinceText("charco-redondo")).toBe("Está en la provincia de Cádiz");
    expect(provinceText("mequinenza")).toBe("Está entre las provincias de Huesca y Zaragoza");
    expect(provinceText("inventado")).toBeNull();
  });
});
