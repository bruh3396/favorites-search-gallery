import { LegacyGridSizing } from "@/core/ui/post_grid/legacy/legacy_grid_sizing";
import { Size } from "@/core/utils/geometry/size";
import { readAspectRatio } from "@/core/utils/geometry/aspect_ratio_reader";

export function readLegacyTileSize({ layout, columnCount, gridWidth }: LegacyGridSizing, size: Size): Size {
  if (layout === "native" || gridWidth <= 0 || columnCount <= 0) {
    return { width: 0, height: 0 };
  }
  const aspectRatio = readAspectRatio(size);
  const columnWidth = gridWidth / columnCount;

  if (layout === "row") {
    return { width: columnWidth * aspectRatio, height: columnWidth };
  }
  return layout === "square" ? { width: columnWidth, height: columnWidth } : { width: columnWidth, height: columnWidth / aspectRatio };
}
