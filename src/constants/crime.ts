// Los delitos conocidos de los balances de Interior (OD-62): qué tipos se distinguen, cómo los llama su
// fichero y cómo los llamamos aquí. Lo usan la página /criminalidad y scripts/actualizar-criminalidad.mjs,
// así que no importa nada.

export type CrimeType =
  | "total"
  | "conventional"
  | "homicide"
  | "attemptedHomicide"
  | "injuries"
  | "kidnapping"
  | "sexual"
  | "sexualPenetration"
  | "sexualOther"
  | "robbery"
  | "burglary"
  | "homeBurglary"
  | "theft"
  | "vehicles"
  | "drugs"
  | "otherConventional"
  | "cyber"
  | "cyberFraud"
  | "cyberOther";

/**
 * In the order of the page. `source` is the name in the file, in lower case. `parent` is the type it's
 * part of: the ones of each type add up to it, except the burglaries, which only tell apart those in homes.
 */
export const CRIME_TYPES: { key: CrimeType; name: string; source: string; parent?: CrimeType }[] = [
  { key: "total", name: "Todos los delitos", source: "iii. total infracciones penales" },
  { key: "conventional", name: "Fuera de internet", source: "i. criminalidad convencional", parent: "total" },
  { key: "homicide", name: "Homicidios y asesinatos", source: "1. homicidios dolosos y asesinatos consumados", parent: "conventional" },
  { key: "attemptedHomicide", name: "Intentos de homicidio o asesinato", source: "2. homicidios dolosos y asesinatos en grado tentativa", parent: "conventional" },
  { key: "injuries", name: "Lesiones graves y menos graves, y riñas", source: "3. delitos graves y menos graves de lesiones y riña tumultuaria", parent: "conventional" },
  { key: "kidnapping", name: "Secuestros", source: "4. secuestro", parent: "conventional" },
  { key: "sexual", name: "Contra la libertad sexual", source: "5. delitos contra la libertad sexual", parent: "conventional" },
  { key: "sexualPenetration", name: "Agresiones sexuales con penetración", source: "5.1.-agresión sexual con penetración", parent: "sexual" },
  { key: "sexualOther", name: "Los demás delitos sexuales", source: "5.2.-resto de delitos contra la libertad sexual", parent: "sexual" },
  { key: "robbery", name: "Robos con violencia o intimidación", source: "6. robos con violencia e intimidación", parent: "conventional" },
  { key: "burglary", name: "Robos con fuerza en casas, locales y otras instalaciones", source: "7. robos con fuerza en domicilios, establecimientos y otras instalaciones", parent: "conventional" },
  { key: "homeBurglary", name: "Solo en casas", source: "7.1.-robos con fuerza en domicilios", parent: "burglary" },
  { key: "theft", name: "Hurtos", source: "8. hurtos", parent: "conventional" },
  { key: "vehicles", name: "Sustracciones de vehículos", source: "9. sustracciones de vehículos", parent: "conventional" },
  { key: "drugs", name: "Tráfico de drogas", source: "10. tráfico de drogas", parent: "conventional" },
  { key: "otherConventional", name: "Los demás delitos fuera de internet", source: "11. resto de criminalidad convencional", parent: "conventional" },
  { key: "cyber", name: "Por internet o medios informáticos", source: "ii. cibercriminalidad (infracciones penales cometidas en/por medio ciber)", parent: "total" },
  { key: "cyberFraud", name: "Estafas informáticas", source: "12.-estafas informáticas", parent: "cyber" },
  { key: "cyberOther", name: "Los demás ciberdelitos", source: "13.-otros ciberdelitos", parent: "cyber" },
];

/**
 * The first year of the series. The total means the same since then: the last big change of method is of
 * 2015, when the reform of the Criminal Code turned the «faltas» into minor offences. The types don't:
 * the file tells the cybercrime apart only since the end of 2022.
 */
export const CRIME_START = 2016;

/** With fewer cases than this in either of the two years, a percentage says more about chance than about crime. */
export const MIN_CASES = 100;

/** Last month and day of each quarter: the balances always count from the 1st of January. */
export const QUARTER_ENDS = ["03-31", "06-30", "09-30", "12-31"];
