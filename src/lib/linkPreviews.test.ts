import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { linkPreviews } from "./linkPreviews";

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));
const previews = linkPreviews(read("embalses.json"), read("carburantes.json"));

describe("linkPreviews", () => {
  it("has at most one preview per page", () => {
    const paths = previews.map((p) => p.path);
    expect(new Set(paths).size).toBe(paths.length);
  });

  it("only uses images that exist", () => {
    for (const { image } of previews) expect(existsSync(`public/og/${image}`), image).toBe(true);
  });

  it("covers reservoirs, basins, provinces, the islands and the teletext", () => {
    const paths = previews.map((p) => p.path);
    expect(paths).toEqual(
      expect.arrayContaining(["embalses", "embalses/alcantara", "embalses/cuenca/tajo", "embalses/provincia/cadiz", "embalses/cuenca/gran-canaria", "embalses/cuenca/ceuta", "embalses/teletexto/888"]),
    );
  });

  it("covers the fuel prices of Spain and of every province", () => {
    const paths = previews.map((p) => p.path);
    expect(paths).toEqual(expect.arrayContaining(["carburantes", "carburantes/cadiz", "carburantes/santa-cruz-de-tenerife", "carburantes/ceuta"]));
    expect(paths.filter((p) => p.startsWith("carburantes/"))).toHaveLength(52);
  });
});
