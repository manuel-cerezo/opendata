import { describe, expect, it } from "vitest";
import { constrainView, INITIAL_VIEW, mapPoint, MAX_ZOOM, zoomView } from "./mapViewport";

describe("map viewport coordinates", () => {
  it("accounts for letterboxing, page offsets, and the current zoom", () => {
    const view = zoomView(INITIAL_VIEW, 2, { x: INITIAL_VIEW.width / 2, y: INITIAL_VIEW.height / 2 });
    const rect = { left: 80, top: 100, width: INITIAL_VIEW.width * 3, height: INITIAL_VIEW.height };
    const center = mapPoint({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }, rect, view);
    expect(center.x).toBeCloseTo(INITIAL_VIEW.width / 2);
    expect(center.y).toBeCloseTo(INITIAL_VIEW.height / 2);
    const moved = mapPoint({ x: rect.left + rect.width / 2 + 20, y: rect.top + rect.height / 2 }, rect, view);
    expect(moved.x - center.x).toBeCloseTo(10);
  });

  it("keeps the pinch anchor under the moving midpoint", () => {
    const anchor = { x: 200, y: 200 };
    const destination = { x: 300, y: 240 };
    const next = zoomView(INITIAL_VIEW, 2, anchor, destination);
    expect(next.x + destination.x / 2).toBeCloseTo(anchor.x);
    expect(next.y + destination.y / 2).toBeCloseTo(anchor.y);
  });

  it("limits both zoom directions and prevents dragging the map completely out of view", () => {
    const anchor = { x: INITIAL_VIEW.width / 2, y: INITIAL_VIEW.height / 2 };
    expect(zoomView(INITIAL_VIEW, 100, anchor).width).toBeCloseTo(INITIAL_VIEW.width / MAX_ZOOM);
    expect(zoomView(INITIAL_VIEW, 0.001, anchor)).toEqual(INITIAL_VIEW);
    const beyond = constrainView({ ...INITIAL_VIEW, x: -1e6, y: 1e6 });
    expect(beyond.x).toBe(-INITIAL_VIEW.width / 4);
    expect(beyond.y).toBe(INITIAL_VIEW.height / 4);
  });
});
