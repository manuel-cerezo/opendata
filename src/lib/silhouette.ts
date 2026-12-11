/**
 * How far the water reaches from the dam when the reservoir holds `percent` of
 * its capacity, so that the blue covers that share of the outline.
 * `radii` are the distances that cover 0, 5, 10… 100 % of the surface.
 */
export function waterRadius(radii: number[], percent: number): number {
  if (!radii.length) return 0;
  const steps = radii.length - 1;
  const position = (Math.max(0, Math.min(100, percent)) / 100) * steps;
  const low = Math.floor(position);
  if (low >= steps) return radii[steps];
  return radii[low] + (radii[low + 1] - radii[low]) * (position - low);
}

const NICE = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50];

/**
 * A round length for the scale bar, about a quarter of the drawing, and its
 * length in drawing units. `km` is what `units` measure.
 */
export function scaleBar(km: number, units: number): { km: number; length: number } {
  const target = km / 4;
  const nice = NICE.reduce((best, step) => (Math.abs(step - target) < Math.abs(best - target) ? step : best));
  return { km: nice, length: (nice / km) * units };
}

/** "0,5 km", "10 km". */
export const formatKm = (km: number) => `${km.toLocaleString("es-ES")} km`;
