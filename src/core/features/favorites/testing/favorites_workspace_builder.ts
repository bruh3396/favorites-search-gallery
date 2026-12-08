import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/features/favorites/workspace/favorites_workspace_snapshot";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesWorkspace } from "@/core/features/favorites/workspace/favorites_workspace";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { RandomSource } from "@/core/utils/random/random_source";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { buildFavoritesSearch } from "@/core/features/favorites/testing/favorites_search_builder";
import { buildFavoritesSearchIndex } from "@/core/features/favorites/testing/favorites_search_index_builder";
import { createFavoritesTab } from "@/core/features/favorites/workspace/favorites_tab";

export function buildFavoritesWorkspace({
  favoritesSearchIndex = buildFavoritesSearchIndex(),
  storedValueStorage = new MemoryLocalKeyedValues(),
  pageSize = 50,
  randomSource = new MemoryRandomSource()
}: {
  favoritesSearchIndex?: FavoritesSearchIndex;
  storedValueStorage?: StoredValueStorage;
  pageSize?: number;
  randomSource?: RandomSource;
} = {}): FavoritesWorkspace {
  return new FavoritesWorkspace({
    favoritesWorkspaceSnapshot: new KeyedStoredValue(
      { key: "workspace", defaultValue: DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT },
      { storedValueStorage, codec: FAVORITES_WORKSPACE_SNAPSHOT_CODEC }
    ),
    createTab: (favoritesSearchOptions, favoritesTabView) => createFavoritesTab(
      { pageSize },
      buildFavoritesSearch(favoritesSearchIndex, favoritesSearchOptions),
      favoritesTabView
    ),
    randomSource
  });
}
