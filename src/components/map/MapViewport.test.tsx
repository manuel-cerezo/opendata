import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Link, MemoryRouter, useLocation } from "react-router-dom";
import { MapViewport } from "./MapViewport";
import { INITIAL_VIEW, MAX_ZOOM } from "@/lib/mapViewport";

beforeEach(() => {
  // jsdom has mouse events but not pointer events or SVG pointer capture.
  vi.stubGlobal("PointerEvent", class extends MouseEvent {
    pointerId: number;
    pointerType: string;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.pointerId = init.pointerId ?? 1;
      this.pointerType = init.pointerType ?? "mouse";
    }
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    left: 0, top: 0, width: INITIAL_VIEW.width, height: INITIAL_VIEW.height,
    right: INITIAL_VIEW.width, bottom: INITIAL_VIEW.height, x: 0, y: 0, toJSON: () => ({}),
  });
});

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function CurrentPath() { return <output aria-label="Ruta actual">{useLocation().pathname}</output>; }

function renderMap() {
  const navigate = vi.fn();
  const hover = vi.fn();
  render(
    <MemoryRouter>
      <MapViewport label="Mapa de prueba" onInteractionStart={hover} onClickCapture={navigate}>
        <Link to="/embalses/alcantara"><circle cx="300" cy="200" r="10" /><title>Alcántara</title></Link>
      </MapViewport>
      <CurrentPath />
    </MemoryRouter>,
  );
  const svg = screen.getByRole("group", { name: "Mapa de prueba" });
  Object.defineProperties(svg, {
    setPointerCapture: { value: vi.fn() },
    hasPointerCapture: { value: () => false },
    releasePointerCapture: { value: vi.fn() },
  });
  const view = () => svg.getAttribute("viewBox")!.split(" ").map(Number);
  return { svg, view, navigate, hover, circle: svg.querySelector("circle")! };
}

describe("MapViewport", () => {
  it("zooms with the controls, clamps the zoom, and resets the complete view", () => {
    const { svg, view } = renderMap();
    expect(screen.getByRole("button", { name: "Alejar mapa" })).toBeDisabled();
    for (let i = 0; i < 10; i++) fireEvent.click(screen.getByRole("button", { name: "Acercar mapa" }));
    expect(INITIAL_VIEW.width / view()[2]).toBeCloseTo(MAX_ZOOM);
    expect(screen.getByRole("button", { name: "Acercar mapa" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Restablecer vista del mapa" }));
    expect(svg).toHaveAttribute("viewBox", `0 0 ${INITIAL_VIEW.width} ${INITIAL_VIEW.height}`);
  });

  it("zooms under the wheel cursor and prevents page scrolling", () => {
    const { svg, view } = renderMap();
    const event = new WheelEvent("wheel", { deltaY: -120, clientX: 100, clientY: 100, cancelable: true, bubbles: true });
    fireEvent(svg, event);
    const [x, y, width] = view();
    expect(event.defaultPrevented).toBe(true);
    expect(width).toBeLessThan(INITIAL_VIEW.width);
    expect(x + 100 * width / INITIAL_VIEW.width).toBeCloseTo(100);
    expect(y + 100 * width / INITIAL_VIEW.width).toBeCloseTo(100);
  });

  it("allows an ordinary click with small pointer jitter to open a place", () => {
    const { circle, svg, navigate } = renderMap();
    fireEvent.pointerDown(circle, { pointerId: 1, clientX: 300, clientY: 200 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 302, clientY: 202 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    fireEvent.click(circle, { detail: 1 });
    expect(navigate).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Ruta actual")).toHaveTextContent("/embalses/alcantara");
    expect(svg.setPointerCapture).not.toHaveBeenCalled();
  });

  it("pans and suppresses the click after dragging, then allows a fresh click", () => {
    const { svg, circle, view, navigate } = renderMap();
    fireEvent.pointerDown(circle, { pointerId: 1, clientX: 300, clientY: 200 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 340, clientY: 220 });
    expect(view().slice(0, 2)).toEqual([-40, -20]);
    fireEvent.pointerUp(svg, { pointerId: 1 });
    fireEvent.click(circle, { detail: 1 });
    expect(navigate).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Ruta actual").textContent).toBe("/");
    fireEvent.pointerDown(circle, { pointerId: 2, clientX: 300, clientY: 200 });
    fireEvent.pointerUp(svg, { pointerId: 2 });
    fireEvent.click(circle, { detail: 1 });
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("pinches to zoom and continues dragging smoothly after lifting one finger", () => {
    const { svg, circle, view, navigate } = renderMap();
    fireEvent.pointerDown(circle, { pointerId: 1, pointerType: "touch", clientX: 200, clientY: 200 });
    fireEvent.pointerDown(svg, { pointerId: 2, pointerType: "touch", clientX: 300, clientY: 200 });
    // Touch capture transfers from the original circle to the map during a pinch.
    fireEvent.lostPointerCapture(circle, { pointerId: 1, pointerType: "touch" });
    fireEvent.pointerMove(svg, { pointerId: 2, pointerType: "touch", clientX: 400, clientY: 200 });
    expect(view()[2]).toBeCloseTo(INITIAL_VIEW.width / 2);
    const before = view()[0];
    fireEvent.pointerUp(svg, { pointerId: 2, pointerType: "touch" });
    fireEvent.pointerMove(svg, { pointerId: 1, pointerType: "touch", clientX: 220, clientY: 200 });
    expect(view()[0]).toBeCloseTo(before - 10);
    fireEvent.pointerUp(svg, { pointerId: 1, pointerType: "touch" });
    fireEvent.click(circle, { detail: 1 });
    expect(navigate).not.toHaveBeenCalled();
  });

  it("keeps keyboard activation available after a drag and supports keyboard navigation", () => {
    const { svg, circle, view, navigate } = renderMap();
    fireEvent.pointerDown(circle, { pointerId: 1, clientX: 300, clientY: 200 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 340, clientY: 200 });
    fireEvent.pointerUp(svg, { pointerId: 1 });
    fireEvent.click(circle, { detail: 0 });
    expect(navigate).toHaveBeenCalledTimes(1);
    fireEvent.keyDown(svg, { key: "+" });
    expect(view()[2]).toBeLessThan(INITIAL_VIEW.width);
    const before = view()[0];
    fireEvent.keyDown(svg, { key: "ArrowRight" });
    expect(view()[0]).toBeGreaterThan(before);
    fireEvent.keyDown(svg, { key: "Home" });
    expect(view().slice(0, 2)).toEqual([0, 0]);
  });

  it("clears a cancelled gesture and ignores right-button drags", () => {
    const { svg, view } = renderMap();
    fireEvent.pointerDown(svg, { pointerId: 1, pointerType: "touch", clientX: 200, clientY: 200 });
    fireEvent.pointerCancel(svg, { pointerId: 1, pointerType: "touch" });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 300, clientY: 200 });
    fireEvent.pointerDown(svg, { pointerId: 2, button: 2, clientX: 200, clientY: 200 });
    fireEvent.pointerMove(svg, { pointerId: 2, button: 2, clientX: 300, clientY: 200 });
    expect(view().slice(0, 2)).toEqual([0, 0]);
  });

  it("ends presses released outside the map and clears gestures when the window loses focus", () => {
    const { svg, view } = renderMap();
    fireEvent.pointerDown(svg, { pointerId: 1, clientX: 200, clientY: 200 });
    fireEvent.pointerUp(window, { pointerId: 1 });
    fireEvent.pointerMove(svg, { pointerId: 1, clientX: 300, clientY: 200 });
    expect(view().slice(0, 2)).toEqual([0, 0]);
    fireEvent.pointerDown(svg, { pointerId: 2, clientX: 200, clientY: 200 });
    fireEvent.blur(window);
    fireEvent.pointerMove(svg, { pointerId: 2, clientX: 300, clientY: 200 });
    expect(view().slice(0, 2)).toEqual([0, 0]);
  });
});
