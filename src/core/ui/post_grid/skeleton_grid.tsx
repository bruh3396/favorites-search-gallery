import { Readable, effect } from "@/core/utils/reactive/signal";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { LegacyPostGridClass } from "@/core/ui/post_grid/legacy/legacy_post_grid";
import { Size } from "@/core/utils/geometry/size";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { clamp } from "@/core/utils/number/number_utilities";
import { h } from "@/core/ui/h/h";
import { setTileAspectRatio } from "@/core/ui/post_grid/tile/tile_aspect_ratio_setter";
import { tileLegacyGrid } from "@/core/ui/post_grid/legacy/legacy_grid_tiler";

export const SkeletonGridClass = {
  root: "fsg-SkeletonGrid"
} as const;

const MAX_TILE_COUNT = 50;

export interface SkeletonGridProps {
  sizes: readonly Size[];
  layout: Readable<GridLayoutKind>;
  columnCount: Readable<number>;
  count: number;
}

export function SkeletonGrid({ sizes, layout, columnCount, count }: SkeletonGridProps): HTMLElement {
  const tiles = sizes.slice(0, clamp(count, 0, MAX_TILE_COUNT)).map(createSkeletonTile);
  const root = <div className={`${LegacyPostGridClass.root} ${SkeletonGridClass.root}`} aria-hidden="true" />;

  effect(() => tileLegacyGrid(root, tiles, { layout: layout.value, columnCount: columnCount.value }));
  return root;
}

function createSkeletonTile(size: Size): HTMLElement {
  const tile = <div className={TileClass.root} />;

  setTileAspectRatio(tile, size);
  return tile;
}
