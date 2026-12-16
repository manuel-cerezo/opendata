import { describe, expect, it } from "vitest";
import { MAX_DAM_KM, pointKm, provinceList, provinceName, reservoirProvinces, serialize } from "./provincias-embalses.mjs";

describe("provinceName", () => {
  it("writes the province as it is said in Spanish", () => {
    expect(provinceName("Coruña, A")).toBe("A Coruña");
    expect(provinceName("Rioja, La")).toBe("La Rioja");
    expect(provinceName("Balears, Illes")).toBe("Illes Balears");
    expect(provinceName("Alicante/Alacant")).toBe("Alicante");
    expect(provinceName("Valencia/Valéncia")).toBe("Valencia");
    expect(provinceName("Castellón/Castelló")).toBe("Castellón");
    expect(provinceName("Araba/Álava")).toBe("Álava");
    expect(provinceName(" Cádiz ")).toBe("Cádiz");
  });
});

describe("provinceList", () => {
  it("reads one province per line, in order and without repeats", () => {
    expect(provinceList("Huesca\nZaragoza")).toEqual(["Huesca", "Zaragoza"]);
    expect(provinceList("Toledo\r\nÁvila\nToledo")).toEqual(["Ávila", "Toledo"]);
    expect(provinceList(null)).toEqual([]);
    expect(provinceList(" ")).toEqual([]);
  });
});

describe("reservoirProvinces", () => {
  const embalses = new Map([
    [10, "Cádiz"],
    [20, "Huesca\nZaragoza"],
    [21, "Lleida"],
  ]);
  const dams = [
    { name: "PRESA CERCA", province: "Teruel", lon: -1.0, lat: 40.0 },
    { name: "PRESA LEJOS", province: "Soria", lon: -1.0, lat: 40.1 },
  ];
  const reservoir = (slug, lon = 0, lat = 0) => ({ slug, name: slug, lon, lat });

  it("takes the province of the reservoir that the outline matched", () => {
    const shapes = { a: { code: 10 }, b: { code: [20, 21] } };
    const [a, b] = reservoirProvinces([reservoir("a"), reservoir("b")], shapes, embalses, dams);
    expect(a).toMatchObject({ provinces: ["Cádiz"], from: "embalse" });
    expect(b.provinces).toEqual(["Huesca", "Lleida", "Zaragoza"]);
  });

  it("falls back on the nearest dam, if it is close", () => {
    const [near, far] = reservoirProvinces([reservoir("c", -1.01, 40.0), reservoir("d", 3, 42)], {}, embalses, dams);
    expect(near).toMatchObject({ provinces: ["Teruel"], from: "presa", dam: "PRESA CERCA" });
    expect(near.km).toBeLessThan(MAX_DAM_KM);
    expect(far).toMatchObject({ provinces: [], from: null });
  });
});

describe("pointKm", () => {
  it("measures a few km well enough", () => {
    expect(pointKm([0, 40], [0, 41])).toBeCloseTo(111.2, 0);
    expect(pointKm([0, 40], [1, 40])).toBeCloseTo(85.2, 0);
  });
});

describe("serialize", () => {
  it("writes one reservoir per line, by slug, and leaves out those without province", () => {
    const text = serialize({ name: "Inventario" }, [
      { slug: "b", provinces: ["Soria"] },
      { slug: "a", provinces: ["Cádiz"] },
      { slug: "c", provinces: [] },
    ]);
    expect(JSON.parse(text)).toEqual({ source: { name: "Inventario" }, provinces: { a: ["Cádiz"], b: ["Soria"] } });
    expect(text.indexOf('"a"')).toBeLessThan(text.indexOf('"b"'));
  });
});
