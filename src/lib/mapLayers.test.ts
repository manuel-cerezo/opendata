import { describe, expect, it } from "vitest";
import { DEFAULT_LAYER, layerOf, OTHER_LAYERS } from "./mapLayers";

describe("layerOf", () => {
  it("reads the layer of ?capa=", () => {
    expect(layerOf("lluvia")).toBe("lluvia");
    expect(layerOf("temperatura")).toBe("temperatura");
    expect(layerOf("carburantes")).toBe("carburantes");
    expect(layerOf("aeropuertos")).toBe("aeropuertos");
    expect(layerOf("terremotos")).toBe("terremotos");
  });

  it("falls back to the default layer for anything else, also the names of an object's methods", () => {
    for (const capa of [null, "", "nieve", "toString", "constructor", "__proto__"]) expect(layerOf(capa)).toBe(DEFAULT_LAYER);
  });
});

describe("OTHER_LAYERS", () => {
  it("are the layers that the prerendered home page carries apart, without the default one", () => {
    expect(OTHER_LAYERS).toEqual(["paro", "carburantes", "lluvia", "temperatura", "rios", "aeropuertos", "terremotos"]);
  });
});
