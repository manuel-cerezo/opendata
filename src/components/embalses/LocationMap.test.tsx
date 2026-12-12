import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Reservoir } from "@/lib/api/embalses";
import { LocationMap } from "./LocationMap";

function reservoir(overrides: Partial<Reservoir> & Pick<Reservoir, "id" | "slug" | "name" | "lon" | "lat">): Reservoir {
  return {
    basin: "Tajo",
    use: "supply",
    capacity: 100,
    water: 50,
    weekChange: null,
    yearAgo: null,
    fiveYearMean: null,
    tenYearMean: null,
    ...overrides,
  };
}

// The projection puts the frame of the current reservoir (270×110 units) far
// from anything over 60 units of latitude or 140 of longitude away.
const current = reservoir({ id: 1, slug: "actual", name: "Actual", lon: -6.9, lat: 39.8 });
const near = reservoir({ id: 2, slug: "vecino", name: "Vecino", lon: -6, lat: 39.9, capacity: 10 });
const far = reservoir({ id: 3, slug: "lejano", name: "Lejano", lon: -8.6, lat: 42.6, capacity: 10 });

describe("LocationMap", () => {
  it("links the neighbours of the frame with their own page and name", () => {
    render(<LocationMap reservoir={current} reservoirs={[current, near, far]} />);
    const link = screen.getByRole("link", { name: "Ir al embalse de Vecino" });
    expect(link).toHaveAttribute("href", "/embalses/vecino");
    expect(link.textContent).toContain("Vecino");
  });

  it("does not link the current reservoir nor neighbours outside the frame", () => {
    render(<LocationMap reservoir={current} reservoirs={[current, near, far]} />);
    expect(screen.queryByRole("link", { name: "Ir al embalse de Actual" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ir al embalse de Lejano" })).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Situación de Actual en el mapa" })).toBeInTheDocument();
  });

  it("gives every neighbour a tap area larger than its water", () => {
    render(<LocationMap reservoir={current} reservoirs={[current, near]} />);
    const link = screen.getByRole("link", { name: "Ir al embalse de Vecino" });
    const hit = Number(link.querySelector("circle")!.getAttribute("r"));
    expect(hit).toBeGreaterThanOrEqual(9);
  });
});
