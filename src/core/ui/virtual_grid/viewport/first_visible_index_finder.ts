import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { findVisibleRange } from "@/core/ui/virtual_grid/viewport/visible_range_finder";

export function findFirstVisibleIndex(gridLayout: GridLayout, top: number): number {
  const { start, end } = findVisibleRange(gridLayout, top, top + 1);

  for (let index = start; index < end; index += 1) {
    if (gridLayout.tops[index] + gridLayout.heights[index] > top) {
      return index;
    }
  }
  return Math.min(end, Math.max(0, gridLayout.tops.length - 1));
}
