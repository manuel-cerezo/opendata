import { describe, expect, it } from "vitest";
import { FACES, RANGES, SYMBOL_RANGES, TEXT_RANGES, fontFaceCss, sourceUrl, stylesheet, subsetText, unicodeRange } from "./fuentes.mjs";

describe("subsetText", () => {
  it("incluye los caracteres del castellano y los signos de la web", () => {
    const text = subsetText();
    for (const ch of "áéíóúüñÁÉÍÓÚÜÑ¿¡«»ª º²³·×−–—…€çàèòï→▲▼●") expect(text).toContain(ch);
  });

  it("no repite caracteres ni deja fuera el espacio", () => {
    const text = subsetText();
    expect(new Set(text).size).toBe([...text].length);
    expect(text.startsWith(" ")).toBe(true);
  });

  it("cubre todos los rangos, de texto y de símbolos", () => {
    expect(RANGES).toEqual([...TEXT_RANGES, ...SYMBOL_RANGES]);
    expect([...subsetText([[0x41, 0x43]])].join("")).toBe("ABC");
  });
});

describe("unicodeRange", () => {
  it("escribe los rangos en hexadecimal, con los sueltos sin guion", () => {
    expect(unicodeRange([[0x20, 0x7e], [0x20ac, 0x20ac]])).toBe("U+20-7E, U+20AC");
  });

  it("deja los símbolos fuera de las fuentes de reserva", () => {
    const range = unicodeRange();
    expect(range).not.toContain("25B2");
    expect(range).not.toContain("2190");
  });
});

describe("sourceUrl", () => {
  it("fija el commit y codifica los corchetes de las variables", () => {
    expect(sourceUrl("ofl/newsreader/Newsreader[opsz,wght].ttf", "abc")).toBe(
      "https://raw.githubusercontent.com/google/fonts/abc/ofl/newsreader/Newsreader%5Bopsz%2Cwght%5D.ttf",
    );
  });
});

describe("fontFaceCss", () => {
  it("declara cada cara con swap y su woff2", () => {
    const css = fontFaceCss();
    expect(css.match(/@font-face/g)).toHaveLength(FACES.length);
    expect(css.match(/font-display: swap/g)).toHaveLength(FACES.length);
    expect(css).toContain('font-family: "Newsreader";\n  font-style: italic;\n  font-weight: 500;');
    expect(css).toContain('src: url("./assets/fonts/barlow-400.woff2") format("woff2");');
  });

  it("solo sirve las caras que usa la web", () => {
    expect(FACES.map((f) => f.file)).toEqual([
      "barlow-400",
      "barlow-500",
      "barlow-600",
      "barlow-700",
      "newsreader-500",
      "newsreader-500-italic",
      "vt323-400",
    ]);
  });
});

describe("stylesheet", () => {
  it("avisa de que es un fichero generado y añade las reservas", () => {
    const css = stylesheet('@font-face { font-family: "Barlow Fallback"; }\n');
    expect(css.startsWith("/* Generado por `npm run fuentes`")).toBe(true);
    expect(css.trimEnd().endsWith('@font-face { font-family: "Barlow Fallback"; }')).toBe(true);
  });
});
