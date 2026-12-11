import { GridFrame } from "@/core/ui/virtual_grid/layout/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { readColumnWidth } from "@/core/ui/virtual_grid/layout/column_width_reader";

export function computeMasonryLayout(aspectRatios: readonly number[], gridFrame: GridFrame): GridLayout {
  const { columnCount, gap } = gridFrame;
  const columnWidth = readColumnWidth(gridFrame);
  const columnBottoms = new Float64Array(columnCount);
  const lefts = new Float64Array(aspectRatios.length);
  const tops = new Float64Array(aspectRatios.length);
  const heights = new Float64Array(aspectRatios.length);
  let height = 0;
  let tallestCellHeight = 0;

  for (let index = 0; index < aspectRatios.length; index += 1) {
    const column = findShortestColumn(columnBottoms);
    const cellHeight = columnWidth / aspectRatios[index];

    lefts[index] = column * (columnWidth + gap);
    tops[index] = columnBottoms[column];
    heights[index] = cellHeight;
    columnBottoms[column] += cellHeight + gap;
    height = Math.max(height, tops[index] + cellHeight);
    tallestCellHeight = Math.max(tallestCellHeight, cellHeight);
  }
  return { lefts, tops, widths: new Float64Array(aspectRatios.length).fill(columnWidth), heights, height, tallestCellHeight, rowGap: gap };
}

function findShortestColumn(columnBottoms: Float64Array): number {
  let shortestColumn = 0;

  for (let column = 1; column < columnBottoms.length; column += 1) {
    if (columnBottoms[column] < columnBottoms[shortestColumn]) {
      shortestColumn = column;
    }
  }
  return shortestColumn;
}
