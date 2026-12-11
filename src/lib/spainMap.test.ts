import { describe, expect, it } from "vitest";
import type { Reservoir } from "./api/embalses";
import { dotAt, pathBox, reservoirDots } from "./spainMap";

function reservoir(name: string, capacity: number, lon: number): Reservoir {
  return { id: 1, slug: name, name, basin: "Tajo", use: "supply", lon, lat: 40, water: capacity / 4, capacity, weekChange: 0, yearAgo: null, fiveYearMean: null, tenYearMean: null };
}

const dots = reservoirDots([reservoir("pequeño", 10, -4), reservoir("grande", 3000, -4), reservoir("lejano", 100, -1)]);
const { x, y, radius } = dots[0];

describe("reservoirDots", () => {
  it("goes from large to small, with areas to scale", () => {
    expect(dots.map((d) => d.reservoir.name)).toEqual(["grande", "lejano", "pequeño"]);
    expect(dots[0].waterRadius).toBeCloseTo(radius / 2);
  });
});

describe("dotAt", () => {
  const nameAt = (px: number, py: number) => dotAt(dots, px, py, 5)?.reservoir.name;

  it("prefers the smallest circle under the pointer", () => {
    expect(nameAt(x, y)).toBe("pequeño");
    expect(nameAt(x + radius - 1, y)).toBe("grande");
  });

  it("forgives near misses, but not far ones", () => {
    expect(nameAt(x + radius + 4, y)).toBe("grande");
    expect(nameAt(x + radius + 6, y)).toBeUndefined();
  });
});

describe("pathBox", () => {
  it("follows relative lines across every piece", () => {
    expect(pathBox("M10 20l5 -3 -8 10zM2 1l1 1z")).toEqual({ x: 2, y: 1, width: 13, height: 26 });
  });
});
