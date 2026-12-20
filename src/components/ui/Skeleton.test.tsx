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
    expect(shapes?.querySelector(".sv-skeleton__text")).not.toBeNull();
  });
});

describe("piezas del esqueleto", () => {
  it("son el esqueleto de Savia, que no late con movimiento reducido, y no un spinner", () => {
    const markup = renderToStaticMarkup(
      <>
        <SkeletonLine />
        <SkeletonCard />
        <SkeletonChart />
      </>,
    );
    expect(markup).toContain("sv-skeleton");
    expect(markup).not.toContain("animate-pulse");
    expect(markup).not.toContain("sv-spinner");
  });

  it("la línea ocupa una línea del texto que sustituye", () => {
    const { container } = render(<SkeletonLine width="40%" className="text-lg leading-snug" />);
    const line = container.firstElementChild as HTMLElement;
    expect(line).toHaveClass("sv-skeleton__text", "text-lg", "leading-snug");
    expect(line.style.width).toBe("40%");
  });

  it("el gráfico reserva su altura final", () => {
    const { container } = render(<SkeletonChart height={420} />);
    expect(screen.getByRole("status")).toHaveTextContent("Cargando el gráfico…");
    expect(container.querySelector<HTMLElement>('[aria-hidden="true"] > span')?.style.height).toBe("420px");
  });

  it("la píldora ocupa lo que su texto, sin enseñarlo", () => {
    render(<SkeletonPill className="px-2.5 text-xs">CSV</SkeletonPill>);
    const pill = screen.getByText("CSV");
    expect(pill).toHaveClass("sv-skeleton__pill", "px-2.5", "text-xs");
    expect(pill).toHaveAttribute("aria-hidden", "true");
  });

  it("la tarjeta tiene la caja de DatasetCard", () => {
    const { container } = render(<SkeletonCard index={1} />);
    expect(container.firstElementChild).toHaveClass("sv-card", "sv-card--panel");
    expect(container.querySelector(".text-lg")).not.toBeNull();
  });
});
