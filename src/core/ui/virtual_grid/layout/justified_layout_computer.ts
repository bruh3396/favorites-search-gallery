import { GridFrame } from "@/core/ui/virtual_grid/layout/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/layout/grid_layout";
import { readColumnWidth } from "@/core/ui/virtual_grid/layout/column_width_reader";

interface Row {
  readonly end: number;
  readonly height: number;
}

interface RowFrame {
  readonly width: number;
  readonly gap: number;
  readonly targetHeight: number;
}

export function computeJustifiedLayout(aspectRatios: readonly number[], gridFrame: GridFrame): GridLayout {
  const targetHeight = readColumnWidth(gridFrame);
  const rowFrame = { width: gridFrame.width, gap: gridFrame.gap, targetHeight };
  const lefts = new Float64Array(aspectRatios.length);
  const tops = new Float64Array(aspectRatios.length);
  const widths = new Float64Array(aspectRatios.length);
  const heights = new Float64Array(aspectRatios.length);
  let start = 0;
  let top = 0;
  let height = 0;
  let tallestCellHeight = 0;

  if (targetHeight <= 0) {
    return { lefts, tops, widths, heights, height, tallestCellHeight, rowGap: gridFrame.gap };
  }

  while (start < aspectRatios.length) {
    const row = closeRow(aspectRatios, start, rowFrame);
    let left = 0;

    for (let index = start; index < row.end; index += 1) {
      lefts[index] = left;
      tops[index] = top;
      widths[index] = aspectRatios[index] * row.height;
      heights[index] = row.height;
      left += widths[index] + gridFrame.gap;
    }
    height = top + row.height;
    tallestCellHeight = Math.max(tallestCellHeight, row.height);
    top = height + gridFrame.gap;
    start = row.end;
  }
  return { lefts, tops, widths, heights, height, tallestCellHeight, rowGap: gridFrame.gap };
}

function closeRow(aspectRatios: readonly number[], start: number, { width, gap, targetHeight }: RowFrame): Row {
  const fitHeight = (aspectRatioSum: number, cellCount: number): number => (width - (gap * (cellCount - 1))) / aspectRatioSum;
  let aspectRatioSum = 0;

  for (let end = start + 1; end <= aspectRatios.length; end += 1) {
    aspectRatioSum += aspectRatios[end - 1];
    const fullHeight = fitHeight(aspectRatioSum, end - start);

    if (fullHeight <= targetHeight) {
      const shorterHeight = end - start > 1 ? fitHeight(aspectRatioSum - aspectRatios[end - 1], end - start - 1) : Number.POSITIVE_INFINITY;

      if (Math.abs(shorterHeight - targetHeight) < Math.abs(fullHeight - targetHeight)) {
        return { end: end - 1, height: shorterHeight };
      }
      return { end, height: fullHeight };
    }
  }
  return { end: aspectRatios.length, height: targetHeight };
}
