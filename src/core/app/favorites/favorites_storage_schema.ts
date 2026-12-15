import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/app/favorites/workspace/favorites_workspace_snapshot";
import { isNumber, isString } from "@/core/utils/guard/unknown_utilities";
import { SQUARE_ASPECT_RATIO } from "@/core/utils/geometry/square_aspect_ratio";
import { StoredMapDefinition } from "@/core/utils/storage/stored_map_definition";
import { createListGuard } from "@/core/utils/guard/list_guard";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";

const isAspectRatioList = createListGuard((stored: unknown): stored is number => isNumber(stored) && stored > 0);
const NO_QUERIES: readonly string[] = [];
const DEFAULT_FAVORITE_ASPECT_RATIOS: readonly number[] = Array.from({ length: 24 }, () => SQUARE_ASPECT_RATIO);

export const FAVORITES_STORAGE_SCHEMA = {
  state: {
    favorites: new StoredMapDefinition({
      workspace: createStoredValueDefinition(DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC),
      aspectRatios: createStoredValueDefinition(DEFAULT_FAVORITE_ASPECT_RATIOS, isAspectRatioList)
    }),
    favoritesSearchHistory: createStoredValueDefinition(NO_QUERIES, createListGuard(isString))
  }
};
