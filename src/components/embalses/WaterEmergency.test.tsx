import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { islandBySlug } from "@/lib/islands";
import { WATER_EMERGENCIES, isWaterEmergencyActive, longDate, todayIso, type WaterEmergency as Emergency } from "@/lib/waterEmergency";
import { WaterEmergency } from "./WaterEmergency";

const tenerife = islandBySlug("tenerife")!;
const text = (html: string) => html.replace(/<[^>]+>/g, "");

describe("isWaterEmergencyActive", () => {
  const open: Emergency = { ...WATER_EMERGENCIES.tenerife!, closure: undefined };

  it("is in force up to and including the last day of the extension", () => {
    expect(isWaterEmergencyActive(open, "2025-11-01")).toBe(true);
    expect(isWaterEmergencyActive(open, "2026-02-28")).toBe(true);
    expect(isWaterEmergencyActive(open, "2026-03-01")).toBe(false);
  });

  it("ends on the day an official notice closes it", () => {
    const closed: Emergency = { ...open, closure: { date: "2026-01-15", by: "Cabildo de Tenerife", url: "https://www.tenerife.es/" } };
    expect(isWaterEmergencyActive(closed, "2026-01-14")).toBe(true);
    expect(isWaterEmergencyActive(closed, "2026-01-15")).toBe(false);
  });

  it("knows Tenerife's has ended", () => {
    expect(isWaterEmergencyActive(WATER_EMERGENCIES.tenerife!, "2026-12-12")).toBe(false);
  });
});

describe("WaterEmergency", () => {
  it("never says it is in force once it has ended", () => {
    const html = text(renderToStaticMarkup(<WaterEmergency zone={tenerife} today="2026-12-12" />));
    expect(html).toContain("Tenerife estuvo en emergencia hídrica desde el 29 de mayo de 2024 hasta finales de febrero de 2026");
    expect(html).toContain("la acordó la Junta General del Consejo Insular de Aguas el 16 de octubre de 2025.");
    expect(html).toContain("la dio por terminada el 27 de febrero de 2026");
    expect(html).toContain("Fuente: Consejo Insular de Aguas de Tenerife, anuncio en el BOC n.º\u00a0223, de 10 de noviembre de 2025");
    expect(html).not.toContain("está en emergencia");
  });

  it("says it is in force, and until when, while the extension lasts", () => {
    const html = text(renderToStaticMarkup(<WaterEmergency zone={tenerife} today="2025-12-01" />));
    expect(html).toContain("Tenerife está en emergencia hídrica desde el 29 de mayo de 2024. Según el acuerdo del 16 de octubre de 2025");
    expect(html).toContain("la prorrogó cuatro meses más, hasta finales de febrero de 2026");
  });

  it("links the official documents", () => {
    const html = renderToStaticMarkup(<WaterEmergency zone={tenerife} today="2026-12-12" />);
    expect(html).toContain('href="https://sede.gobiernodecanarias.org/boc/boc-a-2025-223-3803.pdf"');
    expect(html).toContain('href="https://www.tenerife.es/w/tenerife-finaliza-la-emergencia-');
  });

  it("shows nothing for islands without a declaration", () => {
    expect(renderToStaticMarkup(<WaterEmergency zone={islandBySlug("gran-canaria")!} />)).toBe("");
  });
});

describe("dates", () => {
  it("formats days without shifting them", () => {
    expect(longDate("2024-05-29")).toBe("29 de mayo de 2024");
  });

  it("takes today in the Canary Islands", () => {
    expect(todayIso(new Date("2026-02-28T23:30:00Z"))).toBe("2026-02-28");
    expect(todayIso(new Date("2026-07-31T23:30:00Z"))).toBe("2026-08-01");
  });
});
