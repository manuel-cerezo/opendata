// Correspondencias revisadas a mano entre los embalses del boletín (por slug) y
// el código del Inventario de Presas y Embalses del MITECO (CODIGO), o null si
// el embalse no debe llevar silueta. Con varios códigos, se dibujan juntos.
// Ganan siempre al cruce automático.
export const MANUAL = {
  // Otro nombre en el inventario, pero la presa del boletín cae dentro del
  // polígono y la capacidad coincide (±5 %).
  lechago: 1915, // RIO JILOCA (REGULACION): la presa de Lechago regula el Jiloca
  riocobo: 1914, // RIO COVO
  olivargas: 2171, // SOTIEL: la presa de Sotiel-Olivargas
  "la-cabezuela": 1336, // MARISANCHEZ
  certescans: 643, // CERTASCAN

  // El boletín suma los dos embalses, que están unidos (126 + 153 hm³).
  "guadalhorce-guadalteba": [1075, 1066],

  // Son varios lagos de montaña que el boletín suma: no hay una sola silueta.
  "sistema-capdella": null,
  "sistema-valle-de-aran": null,
  "sistema-aguas-limpias": null,
  "sistema-alto-caldares": null,
  "sistema-lagos-espot": null,

  // Las obras del nuevo embalse de Santolea: el inventario (2021) solo tiene el
  // embalse viejo, que se queda Santolea.
  "canon-de-santolea": null,
  "puente-de-santolea": null,
};
