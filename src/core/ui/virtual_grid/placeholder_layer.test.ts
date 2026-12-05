import { describe, expect, test } from "vitest";
import { PlaceholderLayer } from "@/core/ui/virtual_grid/placeholder_layer";
import { computeSquareLayout } from "@/core/ui/virtual_grid/square_layout_computer";

const TEN_CELLS = Array.from({ length: 10 }, () => ({ width: 1, height: 1 }));

function readBoxes(placeholderLayer: PlaceholderLayer): string[] {
  const boxes = [...placeholderLayer.element.querySelectorAll("svg")].flatMap(chunk => [...chunk.querySelectorAll("rect")].map(rect => {
    const top = Number.parseFloat(chunk.style.top) + Number(rect.getAttribute("y"));
    return `${rect.getAttribute("x")},${top}`;
  }));
  return [...new Set(boxes)].sort((a, b) => Number(a.split(",")[1]) - Number(b.split(",")[1]) || a.localeCompare(b));
}

describe("PlaceholderLayer", () => {
  describe("draw", () => {
    test("draws a box for each cell within reach of the viewport, and none further", () => {
      const placeholderLayer = new PlaceholderLayer(document);

      placeholderLayer.draw(computeSquareLayout(TEN_CELLS, { width: 1_000, columnCount: 1, gap: 0 }), 0, 1_000);
      expect(readBoxes(placeholderLayer)).toEqual(["0,0", "0,1000", "0,2000", "0,3000"]);
    });

    test("draws the boxes the viewport moves near and drops the ones it left far behind", () => {
      const placeholderLayer = new PlaceholderLayer(document);
      const gridLayout = computeSquareLayout(TEN_CELLS, { width: 1_000, columnCount: 1, gap: 0 });

      placeholderLayer.draw(gridLayout, 0, 1_000);
      placeholderLayer.draw(gridLayout, 8_000, 1_000);
      expect(readBoxes(placeholderLayer)).toEqual(["0,6000", "0,7000", "0,8000", "0,9000"]);
    });

    test("redraws every box for a new layout", () => {
      const placeholderLayer = new PlaceholderLayer(document);

      placeholderLayer.draw(computeSquareLayout(TEN_CELLS, { width: 1_000, columnCount: 1, gap: 0 }), 0, 1_000);
      placeholderLayer.draw(computeSquareLayout(TEN_CELLS.slice(0, 3), { width: 1_000, columnCount: 2, gap: 0 }), 0, 1_000);
      expect(readBoxes(placeholderLayer)).toEqual(["0,0", "500,0", "0,500"]);
    });
  });
});
