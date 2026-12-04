import { GridFrame } from "@/core/ui/virtual_grid/grid_frame";
import { GridLayout } from "@/core/ui/virtual_grid/grid_layout";
import { Size } from "@/core/utils/geometry/size";
import { readAspectRatio } from "@/core/utils/geometry/aspect_ratio_reader";
import { readColumnWidth } from "@/core/ui/virtual_grid/column_width_reader";

interface Row {
  readonly end: number;
  readonly height: number;
}

interface RowFrame {
  readonly width: number;
  readonly gap: number;
  readonly targetHeight: number;
}

export function computeJustifiedLayout(sizes: readonly Size[], gridFrame: GridFrame): GridLayout {
  const targetHeight = readColumnWidth(gridFrame);
  const rowFrame = { width: gridFrame.width, gap: gridFrame.gap, targetHeight };
  const aspectRatios = sizes.map(readAspectRatio);
  const lefts = new Float64Array(sizes.length);
  const tops = new Float64Array(sizes.length);
  const widths = new Float64Array(sizes.length);
  const heights = new Float64Array(sizes.length);
  let start = 0;
  let top = 0;
  let height = 0;
  let tallestCellHeight = 0;

  if (targetHeight <= 0) {
    return { lefts, tops, widths, heights, height, tallestCellHeight };
  }

  while (start < sizes.length) {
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
  return { lefts, tops, widths, heights, height, tallestCellHeight };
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
