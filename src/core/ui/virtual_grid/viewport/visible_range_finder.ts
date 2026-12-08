import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";

interface VisibleRange {
  readonly start: number;
  readonly end: number;
}

export function findVisibleRange({ tops, tallestCellHeight }: Pick<GridLayout, "tops" | "tallestCellHeight">, top: number, bottom: number): VisibleRange {
  return { start: findFirstTopFrom(tops, top - tallestCellHeight), end: findFirstTopFrom(tops, bottom) };
}

function findFirstTopFrom(tops: Float64Array, y: number): number {
  let low = 0;
  let high = tops.length;

  while (low < high) {
    const middle = Math.floor((low + high) / 2);

    if (tops[middle] < y) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return low;
}
