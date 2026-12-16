import { describe, expect, it } from "vitest";
import {
  adsUrl,
  buildSnapshot,
  findProblem,
  isoDay,
  parseAdsPage,
  parseTypes,
  plainText,
  serialize,
  shorten,
  shouldWrite,
  toAd,
  withoutContacts,
} from "./cipaj.mjs";

// Los tipos tal y como los da https://www.zaragoza.es/sede/servicio/anuncio-juventud/tipo.json (17/12/2026).
const TYPES_BODY = {
  totalCount: 15,
  start: 0,
  rows: 50,
  result: [
    "Alojamientos (demanda)",
    "Alojamientos (oferta)",
    "Clases Particulares (demanda)",
    "Clases Particulares (oferta)",
    "Compra-Venta (demanda)",
    "Compra-Venta (oferta)",
    "Empleo (demanda)",
    "Empleo (oferta)",
    "Gente",
    "Intercambios - compartimos",
    "Prácticas en Empresas (demanda)",
    "Prácticas en Empresas (oferta)",
    "Varios",
    "Voluntariado (demanda)",
    "Voluntariado (oferta)",
  ].map((title, i) => ({ id: i + 1, title })),
};
const types = parseTypes(TYPES_BODY);

const raw = (overrides = {}) => ({
  id: 101,
  title: "Doy clases de inglés",
  description: "<p>Profesora nativa da clases de ingl&eacute;s a domicilio.</p>",
  creationDate: "2026-12-10T09:30:00",
  tipo: { id: 4, title: "Clases Particulares (oferta)" },
  ...overrides,
});

describe("the request", () => {
  it("asks only for the fields that are shown, never the contact ones", () => {
    const fields = new URL(adsUrl(500)).searchParams.get("fl").split(",");
    expect(fields).toEqual(["id", "title", "description", "creationDate", "tipo"]);
    expect(new URL(adsUrl(500)).searchParams.get("start")).toBe("500");
  });
});

describe("the text of an ad", () => {
  it("loses tags and entities", () => {
    expect(plainText("<p>Clases de ingl&eacute;s&nbsp;y <b>franc&#233;s</b></p>")).toBe("Clases de inglés y francés");
  });

  it("loses phones, emails and links", () => {
    const text = "Clases de mates. Teléfono: 666 12 34 56, o +34 976.123.456. Email: ana.perez@gmail.com. Más en www.ejemplo.es/clases";
    const clean = withoutContacts(text);
    expect(clean).not.toMatch(/\d{3}/);
    expect(clean).not.toMatch(/@|www|Teléfono|Email/i);
    expect(clean).toMatch(/^Clases de mates\./);
  });

  it("keeps other numbers, like prices and years", () => {
    expect(withoutContacts("Bici de 2019 por 120 euros")).toBe("Bici de 2019 por 120 euros");
  });

  it("is cut at a word", () => {
    const text = "palabra ".repeat(60).trim();
    const short = shorten(text, 50);
    expect(short.length).toBeLessThanOrEqual(50);
    expect(short).toMatch(/palabra…$/);
    expect(shorten("corto", 50)).toBe("corto");
  });
});

describe("an ad", () => {
  it("keeps the day, the type and the clean text", () => {
    expect(toAd(raw())).toEqual({
      id: "101",
      title: "Doy clases de inglés",
      text: "Profesora nativa da clases de inglés a domicilio.",
      type: 4,
      date: "2026-12-10",
    });
  });

  it("is left out without a date or a type", () => {
    expect(toAd(raw({ creationDate: null }))).toBeNull();
    expect(toAd(raw({ tipo: null }))).toBeNull();
    expect(toAd(raw({ title: " " }))).toBeNull();
  });

  it("reads dates in other formats", () => {
    expect(isoDay("Thu, 10 Dec 2026 09:30:00 GMT")).toBe("2026-12-10");
    expect(isoDay("no")).toBeNull();
  });
});

describe("the file", () => {
  const snapshot = (rawAds, total = rawAds.length) => buildSnapshot({ checked: "2026-12-17", types, total, rawAds });

  it("has the newest ads first", () => {
    const { ads } = snapshot([raw({ id: 1, creationDate: "2026-11-01" }), raw({ id: 2, creationDate: "2026-12-01" })]);
    expect(ads.map((ad) => ad.id)).toEqual(["2", "1"]);
  });

  it("can say that there are no ads", () => {
    const empty = snapshot([], 0);
    expect(empty.total).toBe(0);
    expect(findProblem(empty)).toBeNull();
  });

  it("is not published if the service is odd", () => {
    expect(findProblem(snapshot([raw({ tipo: { id: 99 } })]))).toMatch(/tipo/);
    expect(findProblem({ ...snapshot([]), types: [] })).toMatch(/tipos/);
    expect(findProblem(snapshot([raw({ tipo: null })], 1))).toMatch(/ninguno legible/);
    expect(() => parseAdsPage({})).toThrow();
    expect(() => parseTypes({})).toThrow();
  });

  it("is written when the ads change or the last check is a week old", () => {
    const previous = serialize(snapshot([]));
    const later = (checked, rawAds = []) => ({ ...snapshot(rawAds), checked });
    expect(shouldWrite(later("2026-12-20"), previous)).toBe(false);
    expect(shouldWrite(later("2026-12-24"), previous)).toBe(true);
    expect(shouldWrite(later("2026-12-18", [raw()]), previous)).toBe(true);
    expect(shouldWrite(later("2026-12-18"), null)).toBe(true);
  });
});
