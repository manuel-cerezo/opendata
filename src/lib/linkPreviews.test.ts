import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { linkPreviews } from "./linkPreviews";

const read = (file: string) => JSON.parse(readFileSync(`public/data/${file}`, "utf8"));
const previews = linkPreviews(read("embalses.json"), read("carburantes.json"), read("hipotecas.json"), read("electricidad.json"), {
  registered: read("paro-registrado.json"),
  rates: read("paro-provincias.json"),
}, read("trafico.json"), read("vivienda.json"), read("defunciones.json"), read("aceite.json"), read("banda-ancha.json"), read("incendios.json"), read("padron.json"), read("criminalidad.json"));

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

  it("covers the Euríbor, with its last value in the title", () => {
    expect(previews.find((p) => p.path === "euribor")?.title).toMatch(/^Euríbor hoy: \d,\d{3} % en /);
  });

  it("covers the electricity", () => {
    const electricity = previews.find((p) => p.path === "electricidad");
    expect(electricity?.title).toMatch(/^Electricidad en España: \d+ % renovable/);
    expect(electricity?.image).toBe("electricidad.png");
  });

  it("covers the unemployment of Spain and of every province", () => {
    const paths = previews.map((p) => p.path);
    expect(paths).toEqual(expect.arrayContaining(["paro", "paro/cadiz", "paro/a-coruna", "paro/melilla"]));
    expect(paths.filter((p) => p.startsWith("paro/"))).toHaveLength(52);
  });

  it("covers the dead on the roads", () => {
    const traffic = previews.find((p) => p.path === "trafico");
    expect(traffic?.title).toMatch(/^Muertos en carretera en \d{4}: \d/);
    expect(traffic?.description).toMatch(/carreteras interurbanas/);
    expect(traffic?.image).toBe("trafico.png");
  });

  it("covers the value of housing", () => {
    const housing = previews.find((p) => p.path === "vivienda");
    expect(housing?.title).toMatch(/^Valor de la vivienda por provincias: \d[\d.]* €\/m²$/);
    expect(housing?.description).toMatch(/se tasó en/);
    expect(housing?.image).toBe("vivienda.png");
  });

  it("covers the deaths of each week", () => {
    const deaths = previews.find((p) => p.path === "defunciones");
    expect(deaths?.title).toBe("Defunciones por semana en España y comunidades");
    expect(deaths?.description).toMatch(/^En la semana del .+ de \d{4} murieron en España \d[\d.]* personas\./);
    expect(deaths?.image).toBe("defunciones.png");
  });

  it("covers the price of olive oil, and says that it isn't the one of the shop", () => {
    const oil = previews.find((p) => p.path === "aceite");
    expect(oil?.title).toBe("Precio del aceite de oliva en origen, semana a semana");
    expect(oil?.description).toMatch(/virgen extra se pagó a \d+,\d\d €\/kg en origen, no en la tienda, en la semana del .+ de \d{4}\./);
    expect(oil?.image).toBe("aceite.png");
  });

  it("covers the lines of broadband", () => {
    const broadband = previews.find((p) => p.path === "banda-ancha");
    expect(broadband?.title).toBe("Fibra, ADSL y cable en España, por provincia");
    expect(broadband?.description).toMatch(/^El \d+ % de las líneas de internet fijo de España eran de fibra en [a-z]+ de \d{4}\./);
    expect(broadband?.image).toBe("banda-ancha.png");
  });

  it("covers the area burned, and says that it's an estimate from satellites", () => {
    const fires = previews.find((p) => p.path === "incendios");
    expect(fires?.title).toBe("Superficie quemada por incendios en España");
    expect(fires?.description).toMatch(/España.*satélite.*EFFIS\.$/);
    expect(fires?.image).toBe("incendios.png");
  });

  it("covers the people of the municipalities, in a page per province", () => {
    const paths = previews.map((p) => p.path);
    expect(paths).toEqual(expect.arrayContaining(["padron", "padron/cadiz", "padron/a-coruna", "padron/melilla"]));
    expect(paths.filter((p) => p.startsWith("padron/"))).toHaveLength(52);
    expect(previews.find((p) => p.path === "padron/cadiz")?.image).toBe("padron.png");
  });

  it("covers the offences known to the police, without ranking the provinces", () => {
    const crime = previews.find((p) => p.path === "criminalidad");
    expect(crime?.title).toBe("Delitos conocidos en España, por provincia");
    expect(crime?.description).toMatch(/delitos conocidos por cada 1\.000 habitantes en España, de enero a/);
    expect(crime?.image).toBe("criminalidad.png");
  });
});
