import { describe, expect, it } from "vitest";
import { formatKm, scaleBar, waterRadius } from "./silhouette";

const radii = Array.from({ length: 21 }, (_, k) => k * 10);

describe("waterRadius", () => {
  it("reads the radius of each 5 % and interpolates between them", () => {
    expect(waterRadius(radii, 0)).toBe(0);
    expect(waterRadius(radii, 50)).toBe(100);
    expect(waterRadius(radii, 52.5)).toBe(105);
    expect(waterRadius(radii, 100)).toBe(200);
  });

  it("keeps an overfull or broken figure inside the outline", () => {
    expect(waterRadius(radii, 104)).toBe(200);
    expect(waterRadius(radii, -3)).toBe(0);
    expect(waterRadius([], 50)).toBe(0);
  });
});

describe("scaleBar", () => {
  it("picks a round length near a quarter of the drawing", () => {
    expect(scaleBar(40, 400)).toEqual({ km: 10, length: 100 });
    expect(scaleBar(5.2, 400)).toEqual({ km: 1, length: 400 / 5.2 });
    expect(scaleBar(0.9, 400).km).toBe(0.2);
  });

  it("writes kilometres the Spanish way", () => {
    expect(formatKm(0.5)).toBe("0,5 km");
    expect(formatKm(20)).toBe("20 km");
  });
});
