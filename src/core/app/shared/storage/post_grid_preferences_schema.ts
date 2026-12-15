import { GRID_LAYOUT_KINDS, GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { THUMBNAIL_QUALITIES, ThumbnailQuality } from "@/core/features/thumbnails/thumbnail_quality";
import { TILE_HEART_VISIBILITIES, TileHeartVisibility } from "@/core/ui/post_grid/tile/tile_heart_visibility";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";

export const POST_GRID_PREFERENCES_SCHEMA = {
  layout: createStoredValueDefinition<GridLayoutKind>("column", createOneOfGuard(GRID_LAYOUT_KINDS)),
  thumbnailQuality: createStoredValueDefinition<ThumbnailQuality>("medium", createOneOfGuard(THUMBNAIL_QUALITIES)),
  tileHeartVisibility: createStoredValueDefinition<TileHeartVisibility>("off", createOneOfGuard(TILE_HEART_VISIBILITIES))
};
