import { CAPITALS } from "@/constants/capitals";
import map from "@/data/teletextMap.json";
import type { RainForecast } from "./api/lluvia";

/** Less than this in a day (l/m²) is not worth an umbrella. */
const WET_DAY = 1;

export interface RainyPlace {
  code: string;
  name: string;
  /** Litres per square metre in the whole week. */
  total: number;
  /** ISO date of the first day of rain. */
  from: string;
}

/** The places where it will rain, the wettest first. */
export function rainyPlaces({ days, provinces }: RainForecast): RainyPlace[] {
  return Object.entries(provinces)
    .flatMap(([code, rain]) => {
      const first = rain.findIndex((mm) => mm >= WET_DAY);
      if (first === -1) return [];
      return { code, name: CAPITALS[code].name, total: rain.reduce((a, b) => a + b, 0), from: days[first] };
    })
    .sort((a, b) => b.total - a.total);
}

/** Steps of the map, from dry to wet: where each one starts, in l/m². */
export const RAIN_LEVELS = [
  { from: 0, label: "Nada", color: "#ffff00" },
  { from: WET_DAY, label: "Poco", color: "#00ff00" },
  { from: 10, label: "Bastante", color: "#00ffff" },
  { from: 30, label: "Mucho", color: "#0040ff" },
];

export function rainLevel(total: number): number {
  return RAIN_LEVELS.filter(({ from }) => total >= from).length - 1;
}

/** Measures in blocks. The Canary Islands go in a box, as in any weather map. */
export const RAIN_MAP = { columns: map.columns, rows: map.rows.length, canary: map.canary, cities: map.cities };

/** The blocks of the map of Spain in each of the levels. */
export function rainMap(forecast: RainForecast): [x: number, y: number][][] {
  const levels: [number, number][][] = RAIN_LEVELS.map(() => []);
  const rainy = new Map(rainyPlaces(forecast).map((p) => [p.code, p.total]));
  map.rows.forEach((row, y) => {
    for (let x = 0; x < map.columns; x++) {
      // Two characters per block: the code of its province, or blanks.
      const code = row.slice(x * 2, x * 2 + 2);
      if (code.trim()) levels[rainLevel(rainy.get(code) ?? 0)].push([x, y]);
    }
  });
  return levels;
}
