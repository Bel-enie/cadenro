import { describe, expect, it } from "vitest";
import { categoryTiles } from "@/components/category-tiles";

const href = (c: string) => (c ? `/m?c=${c}` : "/m");

describe("categoryTiles", () => {
  it("puts All first and counts kitchens, not dishes, per category", () => {
    const tiles = categoryTiles(
      [
        { categories: ["Rice", "Grill", "Rice"] },
        { categories: ["Drinks", "Rice"] },
      ],
      "",
      href,
    );
    expect(tiles.map((t) => [t.label, t.count])).toEqual([
      ["All", 2],
      ["Drinks", 1],
      ["Grill", 1],
      ["Rice", 2],
    ]);
    expect(tiles[0]).toMatchObject({ key: "", href: "/m", active: true });
  });

  it("marks only the chosen category active and builds its link", () => {
    const tiles = categoryTiles([{ categories: ["Rice", "Swallow"] }], "Swallow", href);
    expect(tiles.filter((t) => t.active).map((t) => t.key)).toEqual(["Swallow"]);
    expect(tiles.find((t) => t.key === "Swallow")?.href).toBe("/m?c=Swallow");
  });
});
