import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { Loading, SkeletonCard, SkeletonChart, SkeletonLine, SkeletonPill } from "./Skeleton";

describe("Loading", () => {
  it("marca el bloque como ocupado y lo anuncia a los lectores de pantalla", () => {
    const { container } = render(
      <Loading label="Buscando lo último…" className="space-y-3">
        <SkeletonLine />
      </Loading>,
    );
    expect(container.firstElementChild).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("status")).toHaveTextContent("Buscando lo último…");
    expect(screen.getByRole("status")).toHaveClass("sr-only");
    // The shapes themselves are not read out.
    const shapes = container.querySelector('[aria-hidden="true"]');
    expect(shapes).toHaveClass("space-y-3");
    expect(shapes?.querySelector(".motion-safe\\:animate-pulse")).not.toBeNull();
  });
});

describe("piezas del esqueleto", () => {
  it("pulsa solo si el visitante no pide menos movimiento", () => {
    const markup = renderToStaticMarkup(
      <>
        <SkeletonLine />
        <SkeletonCard />
        <SkeletonChart />
      </>,
    );
    expect(markup).toContain("motion-safe:animate-pulse");
    expect(markup).not.toMatch(/(?<!motion-safe:)animate-pulse/);
    expect(markup).not.toContain("animate-spin");
  });

  it("la línea ocupa una línea del texto que sustituye", () => {
    const { container } = render(<SkeletonLine width="40%" className="text-lg leading-snug" />);
    const line = container.firstElementChild as HTMLElement;
    expect(line).toHaveClass("h-[1lh]", "text-lg", "leading-snug");
    expect((line.firstElementChild as HTMLElement).style.width).toBe("40%");
  });

  it("el gráfico reserva su altura final", () => {
    const { container } = render(<SkeletonChart height={420} />);
    expect(screen.getByRole("status")).toHaveTextContent("Cargando el gráfico…");
    expect(container.querySelector<HTMLElement>('[aria-hidden="true"] > span')?.style.height).toBe("420px");
  });

  it("la píldora ocupa lo que su texto, sin enseñarlo", () => {
    render(<SkeletonPill className="px-2.5 text-xs">CSV</SkeletonPill>);
    const pill = screen.getByText("CSV");
    expect(pill).toHaveClass("text-transparent", "px-2.5", "text-xs");
    expect(pill).toHaveAttribute("aria-hidden", "true");
  });

  it("la tarjeta tiene la caja de DatasetCard", () => {
    const { container } = render(<SkeletonCard index={1} />);
    expect(container.firstElementChild).toHaveClass("border", "border-border", "bg-surface", "p-5");
    expect(container.querySelector(".text-lg")).not.toBeNull();
  });
});
