import { useEffect, useRef, useState, type PointerEvent, type SVGProps } from "react";
import { constrainView, INITIAL_VIEW, mapPoint, MAX_ZOOM, zoomView, type MapView, type Point } from "@/lib/mapViewport";

interface Props extends SVGProps<SVGSVGElement> {
  label: string;
  onInteractionStart: () => void;
}

interface Gesture {
  view: MapView;
  rect: DOMRect;
  points: Point[];
}

const midpoint = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Zoom and gestures stay here so dragging doesn't rerender the map's geography. */
export function MapViewport({ label, children, onInteractionStart, onClickCapture, onPointerMove, ...events }: Props) {
  const svg = useRef<SVGSVGElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [view, setView] = useState(INITIAL_VIEW);
  const current = useRef(view);
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<Gesture | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const interactionStart = useRef(onInteractionStart);
  interactionStart.current = onInteractionStart;

  function update(next: MapView) {
    current.current = next;
    setView(next);
  }

  function rebase() {
    gesture.current = pointers.current.size && svg.current
      ? { view: current.current, rect: svg.current.getBoundingClientRect(), points: [...pointers.current.values()].slice(0, 2) }
      : null;
  }

  function capturePointers() {
    for (const id of pointers.current.keys()) svg.current?.setPointerCapture(id);
  }

  function down(e: PointerEvent<SVGSVGElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (pointers.current.size === 0) suppressClick.current = false;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    interactionStart.current();
    rebase();
    if (pointers.current.size > 1) {
      suppressClick.current = true;
      setDragging(true);
      capturePointers();
    }
  }

  function move(e: PointerEvent<SVGSVGElement>) {
    if (!pointers.current.has(e.pointerId)) {
      if (pointers.current.size === 0) onPointerMove?.(e);
      return;
    }
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const start = gesture.current;
    if (!start || !start.rect.width || !start.rect.height) return;
    const points = [...pointers.current.values()].slice(0, 2);
    if (points.length === 2 && start.points.length === 2) {
      const gap = distance(start.points[0], start.points[1]);
      if (gap < 1) return;
      update(zoomView(start.view, distance(points[0], points[1]) / gap,
        mapPoint(midpoint(start.points[0], start.points[1]), start.rect, start.view),
        mapPoint(midpoint(points[0], points[1]), start.rect, start.view)));
    } else {
      if (!suppressClick.current && distance(points[0], start.points[0]) < 6) return;
      const from = mapPoint(start.points[0], start.rect, start.view);
      const to = mapPoint(points[0], start.rect, start.view);
      update(constrainView({ ...start.view, x: start.view.x + from.x - to.x, y: start.view.y + from.y - to.y }));
    }
    suppressClick.current = true;
    setDragging(true);
    capturePointers();
    e.preventDefault();
  }

  function finish(pointerId: number) {
    if (!pointers.current.delete(pointerId)) return;
    if (svg.current?.hasPointerCapture(pointerId)) svg.current.releasePointerCapture(pointerId);
    if (pointers.current.size === 0) setDragging(false);
    rebase();
  }

  function up(e: PointerEvent<SVGSVGElement>) { finish(e.pointerId); }

  // A press that leaves the SVG before the drag threshold still needs an end.
  useEffect(() => {
    const end = (event: globalThis.PointerEvent) => finish(event.pointerId);
    const blur = () => {
      pointers.current.clear();
      gesture.current = null;
      suppressClick.current = true;
      setDragging(false);
    };
    window.addEventListener("pointerup", end);
    window.addEventListener("pointercancel", end);
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("blur", blur);
    };
  }, []);

  // React's wheel listeners are passive; this local listener can prevent page scrolling.
  useEffect(() => {
    const element = svg.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => {
      const rect = element.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      event.preventDefault();
      interactionStart.current();
      const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rect.height : 1);
      update(zoomView(current.current, Math.exp(-Math.max(-500, Math.min(500, delta)) * 0.002),
        mapPoint({ x: event.clientX, y: event.clientY }, rect, current.current)));
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, []);

  function zoom(factor: number) {
    const rect = svg.current?.getBoundingClientRect();
    const visible = frame.current?.getBoundingClientRect();
    if (!rect?.width || !rect.height || !visible) return;
    interactionStart.current();
    update(zoomView(current.current, factor,
      mapPoint({ x: visible.left + visible.width / 2, y: visible.top + visible.height / 2 }, rect, current.current)));
  }

  const scale = INITIAL_VIEW.width / view.width;
  return (
    <div ref={frame} className="relative flex min-h-0 flex-1 flex-col overflow-hidden md:block md:h-full">
      <svg
        {...events}
        ref={svg}
        viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`}
        className={`-ml-[40%] block min-h-0 w-[142%] max-w-none flex-1 touch-none select-none overflow-visible md:ml-0 md:h-full md:w-full ${dragging ? "cursor-grabbing [&_*]:cursor-grabbing" : "cursor-grab"}`}
        role="group"
        aria-label={label}
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.ctrlKey || e.metaKey || e.altKey) return;
          const directions: Record<string, Point> = { ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 }, ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 } };
          const direction = directions[e.key];
          if (direction) {
            e.preventDefault();
            interactionStart.current();
            update(constrainView({ ...current.current, x: current.current.x + direction.x * current.current.width / 10, y: current.current.y + direction.y * current.current.height / 10 }));
          } else if (e.key === "+" || e.key === "=" || e.key === "-") {
            e.preventDefault();
            zoom(e.key === "-" ? 1 / 1.5 : 1.5);
          } else if (e.key === "Home") {
            e.preventDefault();
            interactionStart.current();
            update(INITIAL_VIEW);
          }
        }}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onLostPointerCapture={(e) => { if (e.target === e.currentTarget) up(e); }}
        onDragStart={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (suppressClick.current && e.detail !== 0) {
            e.preventDefault();
            e.stopPropagation();
            return;
          }
          onClickCapture?.(e);
        }}
      >
        {children}
      </svg>
      {/* Savia's map controls: a row on phones, a column otherwise (--adaptive), with their dividers; 44 px
          under a finger. The controls have a fixed width: in the column they take that of the zoom level, wider, so that
          the dividers go from side to side (Savia doesn't stretch them). */}
      <div role="group" aria-label="Zoom del mapa" className="sv-map__controls sv-map__controls--adaptive absolute right-3 top-3 z-10 pointer-coarse:[--sv-touch-target:2.75rem] md:right-5 md:top-5 md:*:w-full">
        <button type="button" aria-label="Acercar mapa" title="Acercar" disabled={scale >= MAX_ZOOM - 0.001} onClick={() => zoom(1.5)} className="sv-map__control text-2xl">+</button>
        <button type="button" aria-label="Alejar mapa" title="Alejar" disabled={scale <= 1.001} onClick={() => zoom(1 / 1.5)} className="sv-map__control text-2xl">−</button>
        <button type="button" aria-label="Restablecer vista del mapa" title="Restablecer vista" onClick={() => { interactionStart.current(); update(INITIAL_VIEW); }} className="sv-map__control text-2xl">↺</button>
        <output className="flex items-center justify-center px-2 text-[10px] tabular-nums text-muted md:py-1" aria-label="Nivel de zoom">{Math.round(scale * 100)} %</output>
      </div>
    </div>
  );
}
