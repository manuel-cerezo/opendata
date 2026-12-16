import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { linkPreviews } from "./linkPreviews";

const previews = linkPreviews(JSON.parse(readFileSync("public/data/embalses.json", "utf8")));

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
});
