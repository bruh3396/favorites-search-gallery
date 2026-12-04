import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { ObjectFit } from "@/core/utils/geometry/object_fit";

export function readObjectFit(layout: GridLayoutKind): ObjectFit {
  return layout === "square" ? "cover" : "contain";
}
