// CSV pensado para abrirse con doble clic en un Excel en español: UTF-8 con BOM (para
// que respete las tildes), punto y coma como separador, coma decimal, sin separador
// de miles y saltos de línea CRLF. Las celdas vacías son datos que faltan.

const BOM = "﻿";
const SEPARATOR = ";";

/** Una celda: los números con coma decimal; el texto, entre comillas si hace falta. */
export function csvCell(value) {
  if (value == null) return "";
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return "";
    return String(value).replace(".", ",");
  }
  const text = String(value);
  return /[;"\r\n]/.test(text) || text !== text.trim() ? `"${text.replace(/"/g, '""')}"` : text;
}

/**
 * @param columns  [{ header, value: (fila) => celda }], en el orden del fichero
 * @param rows     filas de datos
 */
export function toCsv(columns, rows) {
  const line = (cells) => cells.map(csvCell).join(SEPARATOR);
  const lines = [line(columns.map((c) => c.header)), ...rows.map((row) => line(columns.map((c) => c.value(row))))];
  return `${BOM}${lines.join("\r\n")}\r\n`;
}
