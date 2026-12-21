import { describe, expect, it } from "vitest";
import {
  CHEAPEST,
  PROVINCE_CODES,
  emptyHistory,
  findProblem,
  historyUrl,
  madridDate,
  mergeHistory,
  missingDates,
  parsePrice,
  parseSourceDate,
  serializeHistory,
  serializeSnapshot,
  shiftDate,
  snapshotOf,
  summarize,
} from "./carburantes.mjs";

/** Una gasolinera como las del Ministerio, con lo que importa aquí. */
function station(province, g95, goa, extra = {}) {
  return {
    IDProvincia: province,
    "Tipo Venta": "P",
    "Rótulo": "REPSOL",
    "Dirección": "CALLE  MAYOR, 1 ",
    Municipio: "Pueblo",
    "Precio Gasolina 95 E5": g95,
    "Precio Gasoleo A": goa,
    ...extra,
  };
}

const response = (stations, fecha = "17/12/2026 8:03:05") => ({ Fecha: fecha, ListaEESSPrecio: stations, ResultadoConsulta: "OK" });

/** Un día verosímil: todas las provincias, con bastantes gasolineras en total. */
function plausibleDay(g95 = 1.45, goa = 1.6, date = "2026-12-17") {
  const provinces = Object.fromEntries(PROVINCE_CODES.map((c) => [c, { g95, goa, g95Stations: 200, goaStations: 200 }]));
  return { date, time: "08:03", spain: { g95, goa, g95Stations: 11000, goaStations: 11300 }, provinces, cheapest: {} };
}

describe("parsePrice", () => {
  it("reads the comma of the Ministry", () => {
    expect(parsePrice("1,599")).toBe(1.599);
    expect(parsePrice(" 1,6 ")).toBe(1.6);
  });

  it("leaves out empty and absurd prices", () => {
    for (const text of ["", "  ", undefined, "0,000", "0,1", "9,999", "abc"]) expect(parsePrice(text)).toBeNull();
  });
});

describe("parseSourceDate", () => {
  it("turns the date of the Ministry into ISO and keeps the time", () => {
    expect(parseSourceDate("17/12/2026 1:03:05")).toEqual({ date: "2026-12-17", time: "01:03" });
    expect(parseSourceDate("15/12/2026 0:00:00")).toEqual({ date: "2026-12-15", time: "00:00" });
    expect(parseSourceDate("15/12/2026")).toEqual({ date: "2026-12-15", time: null });
  });

  it("is null without a date", () => {
    expect(parseSourceDate(null)).toBeNull();
    expect(parseSourceDate("ayer")).toBeNull();
  });
});

describe("historyUrl", () => {
  it("asks for the day in the order of the Ministry", () => {
    expect(historyUrl("2026-01-05")).toMatch(/\/EstacionesTerrestresHist\/05-01-2026$/);
  });
});

describe("summarize", () => {
  it("averages each fuel by province and for Spain, one station one vote", () => {
    const day = summarize(
      response([
        station("11", "1,400", "1,600"),
        station("11", "1,500", ""),
        station("28", "1,450", "1,700"),
      ]),
    );
    expect(day.date).toBe("2026-12-17");
    expect(day.time).toBe("08:03");
    expect(day.provinces["11"]).toEqual({ g95: 1.45, g95Stations: 2, goa: 1.6, goaStations: 1 });
    expect(day.provinces["28"]).toEqual({ g95: 1.45, g95Stations: 1, goa: 1.7, goaStations: 1 });
    expect(day.spain).toEqual({ g95: 1.45, goa: 1.65, g95Stations: 3, goaStations: 2 });
  });

  it("rounds to the thousandth, as the prices on the poles", () => {
    const day = summarize(response([station("11", "1,401", "1,6"), station("11", "1,402", "1,6"), station("11", "1,402", "1,6")]));
    expect(day.provinces["11"].g95).toBe(1.402);
  });

  it("leaves out restricted sale, unknown provinces and absurd prices", () => {
    const day = summarize(
      response([
        station("11", "1,400", "1,600"),
        station("11", "1,000", "1,000", { "Tipo Venta": "R" }),
        station("99", "1,000", "1,000"),
        station("11", "0,000", "9,999"),
      ]),
    );
    expect(day.provinces["11"]).toEqual({ g95: 1.4, g95Stations: 1, goa: 1.6, goaStations: 1 });
    expect(day.provinces["99"]).toBeUndefined();
  });

  it("keeps the cheapest stations of each province, cleaned up", () => {
    const stations = [1.5, 1.42, 1.48, 1.41, 1.46, 1.43, 1.47].map((p, i) =>
      station("11", String(p).replace(".", ","), "1,6", { Municipio: `Pueblo ${i}` }),
    );
    const { cheapest } = summarize(response(stations));
    expect(cheapest["11"].g95.map((s) => s.price)).toEqual([1.41, 1.42, 1.43, 1.46, 1.47]);
    expect(cheapest["11"].g95).toHaveLength(CHEAPEST);
    expect(cheapest["11"].g95[0]).toEqual({ price: 1.41, name: "REPSOL", address: "CALLE MAYOR, 1", town: "Pueblo 3" });
  });

  it("fails without a date or a list", () => {
    expect(() => summarize({ Fecha: null, ListaEESSPrecio: [] })).toThrow();
    expect(() => summarize({ Fecha: "17/12/2026 8:00:00" })).toThrow();
  });
});

describe("findProblem", () => {
  it("accepts a plausible day", () => {
    expect(findProblem(plausibleDay(), plausibleDay(1.44, 1.59, "2026-12-16"))).toBeNull();
    expect(findProblem(plausibleDay(), null)).toBeNull();
  });

  it("rejects half a list", () => {
    const day = plausibleDay();
    day.spain.goaStations = 4000;
    expect(findProblem(day, null)).toMatch(/4000 gasolineras/);
  });

  it("rejects a missing province", () => {
    const day = plausibleDay();
    delete day.provinces["51"];
    expect(findProblem(day, null)).toMatch(/faltan provincias en g95: 51/);
  });

  it("rejects absurd averages and jumps from one day to the next", () => {
    expect(findProblem(plausibleDay(0.5), null)).toMatch(/inverosímil/);
    expect(findProblem(plausibleDay(1.9), plausibleDay(1.45, 1.6, "2026-12-16"))).toMatch(/en un día/);
  });

  it("doesn't compare with a later day, when filling the past", () => {
    expect(findProblem(plausibleDay(1.9, 1.6, "2026-01-01"), plausibleDay(1.45, 1.6, "2026-12-16"))).toBeNull();
  });
});

describe("madridDate", () => {
  it("da la fecha de la España peninsular, no la UTC", () => {
    expect(madridDate(new Date("2026-12-21T22:30:00Z"))).toBe("2026-12-21");
    expect(madridDate(new Date("2026-12-21T23:30:00Z"))).toBe("2026-12-22");
    expect(madridDate(new Date("2026-07-01T22:30:00Z"))).toBe("2026-07-02");
  });
});

describe("shiftDate and missingDates", () => {
  it("moves across months and years", () => {
    expect(shiftDate("2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("lists the days without data, the latest first", () => {
    const history = { dates: ["2026-12-13", "2026-12-15"] };
    expect(missingDates(history, "2026-12-12", "2026-12-16")).toEqual(["2026-12-16", "2026-12-14", "2026-12-12"]);
    expect(missingDates(history, "2026-12-12", "2026-12-16", 2)).toEqual(["2026-12-16", "2026-12-14"]);
    expect(missingDates(null, "2026-12-16", "2026-12-15")).toEqual([]);
  });
});

describe("mergeHistory", () => {
  it("adds days in date order and replaces a day already there", () => {
    let history = mergeHistory(emptyHistory(), [plausibleDay(1.5, 1.6, "2026-12-16")]);
    history = mergeHistory(history, [plausibleDay(1.4, 1.6, "2026-12-14"), plausibleDay(1.51, 1.61, "2026-12-16")]);
    expect(history.dates).toEqual(["2026-12-14", "2026-12-16"]);
    expect(history.spain.g95).toEqual([1.4, 1.51]);
    expect(history.provinces["11"].goa).toEqual([1.6, 1.61]);
  });

  it("leaves a gap for a province without data that day", () => {
    const day = plausibleDay(1.5, 1.6, "2026-12-16");
    delete day.provinces["52"];
    const history = mergeHistory(null, [day]);
    expect(history.provinces["52"]).toEqual({ g95: [null], goa: [null] });
  });

  it("survives a round trip through its file", () => {
    const history = mergeHistory(null, [plausibleDay(1.5, 1.6, "2026-12-16")]);
    const read = JSON.parse(serializeHistory(history));
    expect(read.source.license).toBe("CC BY 4.0");
    expect(mergeHistory(read, [])).toEqual(history);
  });
});

describe("snapshotOf", () => {
  it("carries the average of a week before, when the history has it", () => {
    const history = mergeHistory(null, [plausibleDay(1.4, 1.55, "2026-12-10"), plausibleDay(1.45, 1.6, "2026-12-17")]);
    const snapshot = snapshotOf(plausibleDay(), history);
    expect(snapshot.spain).toMatchObject({ g95: 1.45, g95Week: 1.4, goaWeek: 1.55 });
    expect(snapshot.provinces["11"]).toMatchObject({ goa: 1.6, goaWeek: 1.55 });
  });

  it("leaves it empty without that day", () => {
    const snapshot = snapshotOf(plausibleDay(), mergeHistory(null, [plausibleDay(1.4, 1.55, "2026-12-11")]));
    expect(snapshot.spain.g95Week).toBeNull();
    expect(snapshotOf(plausibleDay()).provinces["11"].goaWeek).toBeNull();
  });
});

describe("serializeSnapshot", () => {
  it("writes the provinces in the order of their codes", () => {
    const text = serializeSnapshot(snapshotOf(plausibleDay()));
    expect(text.indexOf('"01"')).toBeLessThan(text.indexOf('"10"'));
    expect(JSON.parse(text).provinces["01"].g95).toBe(1.45);
  });
});
