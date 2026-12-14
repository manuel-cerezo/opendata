import { describe, expect, it } from "vitest";
import type { RiverStation } from "./api/rios";
import { compareFlow, DAM_COLOR, damLabel, damNote, diamond, flowClass, flowColor, formatFlow, NO_DATA_COLOR, riverDots } from "./riverFlow";
import { project } from "./spainMap";

const station = (flow: number | null, normal: number | null, lon = -0.88, lat = 41.66): RiverStation => ({
  id: 1, river: "Ebro", place: "Zaragoza", zone: "Ebro", lon, lat, flow, normal, dam: null,
});
const belowDam = (flow: number | null, normal: number | null, dam = "Gabriel y Galán"): RiverStation => ({ ...station(flow, normal), dam });

describe("flowClass", () => {
  it("compares the week with the usual flow of those dates", () => {
    expect(flowClass(station(30, 78))).toBe("muchLess");
    expect(flowClass(station(93, 154))).toBe("less");
    expect(flowClass(station(42, 34))).toBe("normal");
    expect(flowClass(station(60, 34))).toBe("more");
    expect(flowClass(station(898, 103))).toBe("much");
  });

  it("has nothing to say without data or without a reference", () => {
    expect(flowClass(station(null, 14))).toBeNull();
    expect(flowClass(station(3, null))).toBeNull();
    expect(flowColor(station(null, 14))).toBe(NO_DATA_COLOR);
  });

  it("does not make much of a trickle", () => {
    expect(flowClass(station(0, 0))).toBe("normal");
    expect(flowClass(station(0.05, 0.12))).toBe("normal");
    expect(flowClass(station(0.4, 0))).toBe("much");
  });
});

describe("compareFlow", () => {
  it("says it in words", () => {
    expect(compareFlow(station(898, 103))).toBe("Lleva unas 9 veces lo normal: en estas fechas suele llevar 103 m³/s.");
    expect(compareFlow(station(200, 100))).toBe("Lleva el doble de lo normal: en estas fechas suele llevar 100 m³/s.");
    expect(compareFlow(station(0, 2.21))).toBe("Va seco, y en estas fechas suele llevar 2,2 m³/s.");
    expect(compareFlow(station(42, 34))).toMatch(/^Es lo habitual/);
    expect(compareFlow(station(null, 14.09))).toBe("Esta semana no ha dado dato; en estas fechas suele llevar 14 m³/s.");
    expect(compareFlow(station(null, null))).toBe("Esta semana no ha dado dato.");
  });
});

describe("stations below a dam", () => {
  it("are not painted or told as a flood", () => {
    expect(flowColor(belowDam(51, 0.28))).toBe(DAM_COLOR);
    expect(compareFlow(belowDam(51, 0.28))).toBe("En estas fechas suele soltar 0,28 m³/s.");
    expect(compareFlow(belowDam(null, 14))).toBe("Esta semana no ha dado dato; en estas fechas suele soltar 14 m³/s.");
    expect(compareFlow(belowDam(3, null))).toMatch(/^No hay bastantes años/);
  });

  it("say why", () => {
    expect(damNote("Cedillo")).toBe("Está justo debajo de la presa de Cedillo: mide el agua que suelta el embalse, no lo que trae el río.");
    expect(damLabel("El Atazar")).toBe("Bajo la presa del Atazar");
  });

  it("are drawn as a diamond", () => {
    expect(diamond(10, 10, 4)).toBe("M10 5L15 10L10 15L5 10Z");
  });
});

describe("formatFlow", () => {
  it("keeps decimals only for small rivers", () => {
    expect(formatFlow(0.21)).toBe("0,21 m³/s");
    expect(formatFlow(5.83)).toBe("5,8 m³/s");
    expect(formatFlow(898.06)).toBe("898 m³/s");
  });
});

describe("riverDots", () => {
  const dots = riverDots([station(2, 5), station(925, 111, -7.54, 39.66), station(null, 14, -7, 38.9)]);

  it("puts the largest first, where the reservoirs are", () => {
    expect(dots[0].station.flow).toBe(925);
    // To the hundredth of a unit, for the prerendered HTML.
    const { x, y } = project({ lon: -0.88, lat: 41.66 });
    expect(dots.find((d) => d.station.flow === 2)).toMatchObject({ x: expect.closeTo(x, 2), y: expect.closeTo(y, 2) });
  });

  it("keeps the stations without data, with a small circle", () => {
    expect(dots.find((d) => d.station.flow === null)?.radius).toBe(3);
    expect(dots[0].radius).toBeLessThan(8);
  });
});
