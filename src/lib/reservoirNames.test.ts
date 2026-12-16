import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { ReservoirSnapshot } from "./api/embalses";
import { RESERVOIR_NAMES, aliasRedirects, displayName, listText, otherNames, reservoirAliases, reservoirProvinces } from "./reservoirNames";

const snapshot: ReservoirSnapshot = JSON.parse(readFileSync("public/data/embalses.json", "utf8"));
const slugs = new Set([...snapshot.reservoirs, ...(snapshot.missingReservoirs ?? [])].map((r) => r.slug));

describe("RESERVOIR_NAMES", () => {
  it("only speaks of reservoirs of the bulletin", () => {
    for (const slug of Object.keys(RESERVOIR_NAMES)) expect(slugs.has(slug), slug).toBe(true);
  });

  it("writes in full the names the bulletin abbreviates", () => {
    expect(displayName("loteta-la", "Loteta (La)")).toBe("La Loteta");
    expect(displayName("n-s-de-agavanzal", "Nª Sª de Agavanzal")).toBe("Nuestra Señora del Agavanzal");
    expect(displayName("alcantara", "Alcántara")).toBe("Alcántara");
    expect(otherNames("mequinenza")).toEqual(["Mar de Aragón"]);
    expect(otherNames("alcantara")).toEqual(["José María de Oriol"]);
    expect(otherNames("buseo")).toEqual([]);
  });
});

describe("aliases", () => {
  it("are few, new addresses and lead to a reservoir", () => {
    const aliases = reservoirAliases();
    expect(aliases.length).toBeLessThanOrEqual(6);
    for (const [alias, slug] of aliases) {
      expect(slugs.has(alias), `${alias} ya es un embalse`).toBe(false);
      expect(alias, alias).toMatch(/^[a-z0-9-]+$/);
      expect(slugs.has(slug), slug).toBe(true);
    }
    expect(aliases).toContainEqual(["las-cogotas", "castro-de-las-cogotas"]);
  });

  it("are in public/_redirects with a 301, and only they", () => {
    const lines = readFileSync("public/_redirects", "utf8")
      .split(/\r?\n/)
      .filter((line) => line.startsWith("/embalses/"));
    expect(lines).toEqual(aliasRedirects());
    expect(lines).toContain("/embalses/las-cogotas  /embalses/castro-de-las-cogotas  301");
  });
});

describe("reservoirProvinces", () => {
  it("knows the province of every reservoir of the bulletin", () => {
    for (const r of snapshot.reservoirs) expect(reservoirProvinces(r.slug).length, r.slug).toBeGreaterThan(0);
    expect(reservoirProvinces("charco-redondo")).toEqual(["Cádiz"]);
    expect(reservoirProvinces("castro-de-las-cogotas")).toEqual(["Ávila"]);
    expect(reservoirProvinces("buseo")).toEqual(["Valencia"]);
  });
});

describe("listText", () => {
  it("joins as one says it", () => {
    expect(listText(["Cádiz"])).toBe("Cádiz");
    expect(listText(["Huesca", "Zaragoza"])).toBe("Huesca y Zaragoza");
    expect(listText(["Badajoz", "Cáceres", "Toledo"])).toBe("Badajoz, Cáceres y Toledo");
    expect(listText(["Lugo", "Ibiza"])).toBe("Lugo e Ibiza");
    expect(listText(["Talarn", "Ordino"], "o")).toBe("Talarn u Ordino");
  });
});
