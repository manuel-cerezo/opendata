/**
 * NTI primary sectors (taxonomía de sectores) used by datos.gob.es to
 * classify datasets. The key matches the final segment of the theme URI
 * `http://datos.gob.es/kos/sector-publico/sector/{key}`.
 */
export interface Sector {
  key: string;
  label: string;
}

export const SECTORS: Sector[] = [
  { key: "ciencia-tecnologia", label: "Ciencia y tecnología" },
  { key: "comercio", label: "Comercio" },
  { key: "cultura-ocio", label: "Cultura y ocio" },
  { key: "demografia", label: "Demografía" },
  { key: "deporte", label: "Deporte" },
  { key: "economia", label: "Economía" },
  { key: "educacion", label: "Educación" },
  { key: "empleo", label: "Empleo" },
  { key: "energia", label: "Energía" },
  { key: "hacienda", label: "Hacienda" },
  { key: "industria", label: "Industria" },
  { key: "legislacion-justicia", label: "Legislación y justicia" },
  { key: "medio-ambiente", label: "Medio ambiente" },
  { key: "medio-rural-pesca", label: "Medio rural y pesca" },
  { key: "salud", label: "Salud" },
  { key: "sector-publico", label: "Sector público" },
  { key: "seguridad", label: "Seguridad" },
  { key: "sociedad-bienestar", label: "Sociedad y bienestar" },
  { key: "transporte", label: "Transporte" },
  { key: "turismo", label: "Turismo" },
  { key: "urbanismo-infraestructuras", label: "Urbanismo e infraestructuras" },
  { key: "vivienda", label: "Vivienda" },
];

const SECTOR_MAP = new Map(SECTORS.map((s) => [s.key, s]));

export function sectorLabel(key: string): string {
  return SECTOR_MAP.get(key)?.label ?? key;
}
