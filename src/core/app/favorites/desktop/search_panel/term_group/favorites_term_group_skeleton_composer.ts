import { SkeletonGrid, SkeletonGridProps } from "@/core/ui/post_grid/skeleton_grid";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { Signal } from "@/core/utils/reactive/signal";
import { TERM_GROUP_ASPECT_RATIO } from "@/core/app/favorites/desktop/search_panel/term_group/term_group_aspect_ratio";
import { h } from "@/core/ui/h/h";

const TERM_GROUP_SKELETON_TILE_COUNT = 60;

export type FavoritesTermGroupSkeletonDependencies = Pick<SkeletonGridProps, "columnCount" | "scrollContainer" | "sizeObserver" | "scheduler">;

export function composeFavoritesTermGroupSkeleton(dependencies: FavoritesTermGroupSkeletonDependencies): HTMLElement {
  const { columnCount, scrollContainer, sizeObserver, scheduler } = dependencies;
  return h(SkeletonGrid, {
    aspectRatios: Array.from({ length: TERM_GROUP_SKELETON_TILE_COUNT }, () => TERM_GROUP_ASPECT_RATIO),
    layout: new Signal<GridLayoutKind>("column"),
    columnCount, scrollContainer, sizeObserver, scheduler
  });
}
