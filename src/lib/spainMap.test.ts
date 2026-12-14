import { describe, expect, it } from "vitest";
import type { Reservoir } from "./api/embalses";
import { clipPath, dotAt, pathBox, reservoirDots, roundDot } from "./spainMap";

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

describe("clipPath", () => {
  const d = "M10 20l5 -3 -8 10zM100 100l1 1 -1 0zM2 1l1 1 -1 0z";

  it("keeps whole the pieces inside the box, and drops those outside", () => {
    expect(clipPath(d, { x: 0, y: 0, width: 20, height: 30 })).toBe("M10 20l5 -3 -8 10zM2 1l1 1 -1 0z");
    expect(clipPath(d, { x: 90, y: 90, width: 20, height: 20 })).toBe("M100 100l1 1 -1 0z");
    expect(clipPath(d, { x: 50, y: 50, width: 10, height: 10 })).toBe("");
  });

  it("cuts the pieces across its edges", () => {
    expect(clipPath("M0 0l10 0 0 10 -10 0z", { x: 5, y: -5, width: 10, height: 10 })).toBe("M5 5l0 -5 5 0 0 5z");
    expect(pathBox(clipPath(d, { x: 0, y: 0, width: 12, height: 22 }))).toEqual({ x: 2, y: 1, width: 10, height: 21 });
  });
});

describe("pathBox", () => {
  it("follows relative lines across every piece", () => {
    expect(pathBox("M10 20l5 -3 -8 10zM2 1l1 1z")).toEqual({ x: 2, y: 1, width: 13, height: 26 });
  });
});

describe("roundDot", () => {
  it("keeps a hundredth of a unit, far below a pixel", () => {
    expect(roundDot({ x: 349.10319999999996, y: 248.99040000000002, radius: 13.298289839153682, waterRadius: 12.027 })).toEqual({ x: 349.1, y: 248.99, radius: 13.3, waterRadius: 12.03 });
    expect(roundDot({ x: 1.23456, y: 0, radius: 0.0354 }, 3)).toEqual({ x: 1.235, y: 0, radius: 0.035 });
  });
});
