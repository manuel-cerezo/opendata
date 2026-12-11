import { MAP_HEIGHT, MAP_WIDTH } from "./spainMap";

export interface MapView { x: number; y: number; width: number; height: number }
export interface Point { x: number; y: number }
export const INITIAL_VIEW: MapView = { x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT };
export const MAX_ZOOM = 6;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** A little ocean around the edges lets the cropped mobile map move even at 1×. */
export function constrainView(view: MapView): MapView {
  return {
    ...view,
    x: clamp(view.x, -MAP_WIDTH / 4, MAP_WIDTH * 1.25 - view.width),
    y: clamp(view.y, -MAP_HEIGHT / 4, MAP_HEIGHT * 1.25 - view.height),
  };
}

/** SVG's default xMidYMid meet, including letterboxing on wide screens. */
export function mapPoint(point: Point, rect: Pick<DOMRect, "left" | "top" | "width" | "height">, view: MapView): Point {
  const scale = Math.min(rect.width / view.width, rect.height / view.height);
  return {
    x: view.x + (point.x - rect.left - (rect.width - view.width * scale) / 2) / scale,
    y: view.y + (point.y - rect.top - (rect.height - view.height * scale) / 2) / scale,
  };
}

/** Keep the same map point under the cursor (or moving pinch midpoint). */
export function zoomView(view: MapView, factor: number, anchor: Point, destination = anchor): MapView {
  const zoom = clamp((MAP_WIDTH / view.width) * factor, 1, MAX_ZOOM);
  const width = MAP_WIDTH / zoom;
  const ratio = width / view.width;
  return constrainView({
    x: anchor.x - (destination.x - view.x) * ratio,
    y: anchor.y - (destination.y - view.y) * ratio,
    width,
    height: MAP_HEIGHT / zoom,
  });
}
