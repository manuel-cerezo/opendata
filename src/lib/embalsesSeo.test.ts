import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Reservoir, ReservoirSnapshot } from "./api/embalses";
import { basinChanges, groupByBasin } from "./embalses";
import { groupByProvince } from "./provincias";
import {
  basinDescription,
  basinSubject,
  basinTitle,
  pantanoNames,
  provinceDescription,
  provinceTitle,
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
/** A made-up reservoir, for the cases that the bulletin may not have today. */
const fake = (name: string, slug = "inventado", water = 50, capacity = 100): Reservoir => ({
  ...alcantara,
  name,
  slug,
  water,
  capacity,
});
/** Fixed figures, so that the exact texts don't change with each weekly bulletin. */
const DATE = "2026-12-08";
const fixedAlcantara: Reservoir = { ...alcantara, water: 1418, capacity: 3160, weekChange: -370, yearAgo: 1789 };

describe("titles", () => {
  it("start with what is searched: embalse, nivel, pantano, hoy and the figure", () => {
    expect(spainTitle({ water: 31984, capacity: 56049 })).toBe("Embalses y pantanos de España: nivel hoy, al 57 %");
    expect(basinTitle("Tajo", { water: 5776, capacity: 11056 })).toBe("Cuenca del Tajo: nivel de los embalses hoy, al 52 %");
    expect(reservoirTitle(fixedAlcantara)).toBe("Embalse de Alcántara: nivel del pantano hoy, al 45 %");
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

describe("provinces", () => {
  it("are titled as people search them: «embalses de», «pantanos», «hoy» and the figure", () => {
    expect(provinceTitle("Cádiz", { water: 900, capacity: 2000 })).toBe("Embalses de Cádiz: nivel de los pantanos hoy, al 45 %");
    expect(provinceTitle("Ciudad Real", { water: 100, capacity: 100 })).toBe("Embalses de Ciudad Real: nivel hoy, al 100 %");
    for (const province of groupByProvince(snapshot.reservoirs)) {
      expect(provinceTitle(province.name, province).length, province.name).toBeLessThan(60);
    }
  });

  it("are described with the figure, the date, the week and how many reservoirs", () => {
    const base = { name: "Cádiz", water: 900, capacity: 2000, week: -12, year: 100, date: DATE };
    expect(provinceDescription({ ...base, count: 10 })).toBe(
      "Los embalses y pantanos de Cádiz estaban al 45 % el 8 de diciembre de 2026: 900 de 2.000 hm³, 12 hm³ menos que la semana anterior. Nivel de sus 10 embalses.",
    );
    expect(provinceDescription({ ...base, week: null, year: null, count: 1 })).toBe(
      "Los embalses y pantanos de Cádiz estaban al 45 % el 8 de diciembre de 2026: 900 de 2.000 hm³. Nivel de su embalse.",
    );
    for (const p of groupByProvince(snapshot.reservoirs)) {
      const text = provinceDescription({ ...p, ...basinChanges(p), count: p.reservoirs.length, date });
      expect(text.length, p.name).toBeLessThanOrEqual(160);
    }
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
    const fixedTotals = { water: 31984, capacity: 56049, weekChange: -806, yearAgo: 30572 };
    expect(spainDescription({ date: DATE, totals: fixedTotals })).toBe(
      "Embalses y pantanos de España al 57 %: guardaban 31.984 de 56.049 hm³ el 8 de diciembre de 2026, 806 hm³ menos que la semana anterior.",
    );
    expect(reservoirDescription(fixedAlcantara, DATE)).toBe(
      "El pantano de Alcántara (José María de Oriol, en Cáceres) estaba al 45 % el 8 de diciembre de 2026: 1.418 de 3.160 hm³, 370 hm³ menos que la semana anterior.",
    );
    expect(basinDescription({ name: "Tajo", water: 5776, capacity: 11056, week: -472, year: null, date: DATE })).toBe(
      "Los embalses y pantanos de la cuenca del Tajo estaban al 52 % el 8 de diciembre de 2026: 5.776 de 11.056 hm³, 472 hm³ menos que la semana anterior.",
    );
  });

  it("name the province and the other names of the reservoir", () => {
    expect(reservoirDescription(bySlug("mequinenza"), date)).toMatch(/^El pantano de Mequinenza \(Mar de Aragón, en Huesca y Zaragoza\) estaba al \d+ %/);
    expect(reservoirDescription(bySlug("charco-redondo"), date)).toMatch(/^El pantano de Charco Redondo \(Cádiz\) estaba al \d+ %/);
  });

  it("fall back to last year when the week has no data", () => {
    const withoutWeek = { ...fixedAlcantara, weekChange: null };
    expect(reservoirDescription(withoutWeek, DATE)).toContain("371 hm³ menos que hace un año");
  });

  it("survive a basin without comparable data", () => {
    const empty = { name: "Tajo", water: 100, capacity: 200, week: null, year: null, date: DATE };
    expect(basinDescription(empty)).toBe(
      "Los embalses y pantanos de la cuenca del Tajo estaban al 50 % el 8 de diciembre de 2026: 100 de 200 hm³. Nivel de cada embalse.",
    );
  });

  it("stay within the 160 characters that Google shows", () => {
    const day = Number(date.slice(8));
    expect(spainDescription({ date, totals }).length).toBeLessThanOrEqual(160);
    for (const basin of groupByBasin(snapshot.reservoirs)) {
      const description = basinDescription({ ...basin, ...basinChanges(basin), date });
      expect(description.length, basin.name).toBeLessThanOrEqual(160);
      expect(description, basin.name).toContain(" %");
    }
    for (const reservoir of snapshot.reservoirs) {
      const description = reservoirDescription(reservoir, date);
      expect(description.length, reservoir.name).toBeLessThanOrEqual(160);
      expect(description, reservoir.name).toMatch(new RegExp(` ${day} de \\p{L}+ de ${date.slice(0, 4)}`, "u"));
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
});
