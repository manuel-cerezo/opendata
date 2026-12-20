import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ICO_SIZES, PNG_SIZES, ico, manifest, pngName, pngSize } from "./iconos.mjs";
import { canvas } from "@manuel-cerezo/savia/tokens";

/** Un PNG de mentira: la firma y la cabecera IHDR bastan para leer el tamaño. */
function fakePng(size) {
  const png = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png);
  png.writeUInt32BE(13, 8);
  png.write("IHDR", 12, "ascii");
  png.writeUInt32BE(size, 16);
  png.writeUInt32BE(size, 20);
  return png;
}

describe("ico", () => {
  it("puts each PNG after the directory, with its size", () => {
    const pngs = [16, 32, 48].map(fakePng);
    const file = ico(pngs);
    expect(file.readUInt16LE(2)).toBe(1);
    expect(file.readUInt16LE(4)).toBe(3);
    pngs.forEach((png, i) => {
      const entry = 6 + 16 * i;
      expect(file.readUInt8(entry)).toBe([16, 32, 48][i]);
      expect(file.readUInt16LE(entry + 6)).toBe(32);
      const length = file.readUInt32LE(entry + 8);
      const offset = file.readUInt32LE(entry + 12);
      expect(file.subarray(offset, offset + length)).toEqual(png);
    });
  });

  it("writes 256 px as 0", () => {
    expect(ico([fakePng(256)]).readUInt8(6)).toBe(0);
  });

  it("refuses what is not a PNG or does not fit", () => {
    expect(() => ico([Buffer.from("<svg/>")])).toThrow("No es un PNG");
    expect(() => ico([fakePng(512)])).toThrow("512");
  });
});

describe("manifest", () => {
  it("names the site OpenData and lists the large icons", () => {
    const { name, theme_color, icons } = manifest({ background: "#fbfaf3" });
    expect(name).toBe("OpenData");
    expect(theme_color).toBe("#fbfaf3");
    expect(icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512", "any"]);
  });
});

describe("the published icons", () => {
  it("have the sizes they say", () => {
    for (const size of PNG_SIZES) {
      expect(pngSize(readFileSync(`public/${pngName(size)}`))).toEqual({ width: size, height: size });
    }
    const file = readFileSync("public/favicon.ico");
    expect(ICO_SIZES.map((_, i) => file.readUInt8(6 + 16 * i))).toEqual(ICO_SIZES);
    expect(pngSize(readFileSync("public/apple-touch-icon.png"))).toEqual({ width: 180, height: 180 });
  });

  it("match the manifest", () => {
    const published = JSON.parse(readFileSync("public/site.webmanifest", "utf8"));
    // Savia's light paper (canvas.light in @manuel-cerezo/savia/tokens).
    expect(published).toEqual(manifest({ background: canvas.light }));
  });
});
