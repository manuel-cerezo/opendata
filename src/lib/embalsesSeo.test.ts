import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ReservoirSnapshot } from "./api/embalses";
import {
  basinChanges,
  groupByBasin,
} from "./embalses";
import {
  basinDescription,
  basinTitle,
  reservoirDatasetName,
  reservoirDescription,
  reservoirLabel,
  reservoirTitle,
  spainDescription,
  spainTitle,
} from "./embalsesSeo";

const snapshot: ReservoirSnapshot = JSON.parse(readFileSync("public/data/embalses.json", "utf8"));
const { date, totals } = snapshot;
const alcantara = snapshot.reservoirs.find((r) => r.slug === "alcantara")!;
const tajo = groupByBasin(snapshot.reservoirs).find((b) => b.name === "Tajo")!;

describe("titles", () => {
  it("start with what is searched and keep the figure", () => {
    expect(spainTitle(totals)).toBe("Embalses de España hoy: al 57 %");
    expect(basinTitle("Tajo", tajo)).toBe("Embalses del Tajo hoy: al 52 %");
    expect(reservoirTitle(alcantara)).toBe("Embalse de Alcántara hoy: al 45 %");
  });

  it("leave alone the names that don't admit «Embalse de»", () => {
    const system = { name: "Sistema Capdella", water: 10, capacity: 20 };
    const compound = { name: "Guadalhorce-Guadalteba", water: 120, capacity: 160 };
    expect(reservoirTitle(system)).toBe("Sistema Capdella hoy: al 50 %");
    expect(reservoirTitle(compound)).toBe("Guadalhorce-Guadalteba hoy: al 75 %");
    expect(reservoirDatasetName("Sistema Capdella")).toBe("Nivel de Sistema Capdella");
    expect(reservoirDatasetName("Guadalhorce-Guadalteba")).toBe("Nivel de Guadalhorce-Guadalteba");
  });

  it("don't repeat «Embalse» in names that already carry it", () => {
    expect(reservoirLabel("Embalse de Val")).toBe("Embalse de Val");
    expect(reservoirDatasetName("Embalse de Val")).toBe("Nivel de Embalse de Val");
  });

  it("drop «hoy» from the longest names, before Google cuts them", () => {
    const half = { water: 50, capacity: 100 };
    expect(basinTitle("Cuencas Internas del País Vasco", half)).toBe("Embalses de las Cuencas Internas del País Vasco: al 50 %");
    expect(basinTitle("Cuencas Internas de Cataluña", half)).toBe("Embalses de las Cuencas Internas de Cataluña hoy: al 50 %");
  });

  it("stay close to the 60 characters that Google shows", () => {
    expect(spainTitle(totals).length).toBeLessThanOrEqual(40);
    for (const basin of groupByBasin(snapshot.reservoirs)) {
      expect(basinTitle(basin.name, basin).length, basin.name).toBeLessThanOrEqual(60);
    }
    for (const reservoir of snapshot.reservoirs) {
      expect(reservoirTitle(reservoir).length, reservoir.name).toBeLessThanOrEqual(60);
    }
  });
});

describe("descriptions", () => {
  it("say the figure, the date of the bulletin and the week's change", () => {
    expect(spainDescription({ date, totals })).toBe(
      "Embalses y pantanos de España al 57 %: guardaban 31.984 de 56.049 hm³ el 8 de diciembre de 2026, 806 hm³ menos que la semana anterior.",
    );
    expect(reservoirDescription(alcantara, date)).toBe(
      "El pantano de Alcántara guardaba 1.418 de 3.160 hm³ el 8 de diciembre de 2026, 370 hm³ menos que la semana anterior. Su nivel y su historia desde 1988.",
    );
  });

  it("fall back to last year when the week has no data", () => {
    const withoutWeek = { ...alcantara, weekChange: null };
    expect(reservoirDescription(withoutWeek, date)).toContain("371 hm³ menos que hace un año");
  });

  it("survive a basin without comparable data", () => {
    const empty = { name: "Tajo", water: 100, capacity: 200, week: null, year: null, date };
    const description = basinDescription(empty);
    expect(description).toBe(
      "Los embalses del Tajo guardaban 100 de 200 hm³ el 8 de diciembre de 2026. Nivel de cada embalse de la cuenca.",
    );
  });

  it("stay around the 150 characters that Google shows", () => {
    expect(spainDescription({ date, totals }).length).toBeLessThanOrEqual(160);
    for (const basin of groupByBasin(snapshot.reservoirs)) {
      const description = basinDescription({ ...basin, ...basinChanges(basin), date });
      expect(description.length, basin.name).toBeLessThanOrEqual(160);
    }
    for (const reservoir of snapshot.reservoirs) {
      const description = reservoirDescription(reservoir, date);
      expect(description.length, reservoir.name).toBeLessThanOrEqual(170);
    }
  });

  it("speak of «pantano» where the name allows it", () => {
    expect(reservoirDescription(alcantara, date)).toContain("pantano");
    const system = snapshot.reservoirs.find((r) => r.name.startsWith("Sistema"))!;
    expect(reservoirDescription(system, date)).not.toContain("pantano");
  });
});
