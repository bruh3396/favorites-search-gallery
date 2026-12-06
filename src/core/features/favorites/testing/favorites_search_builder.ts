import { FavoritesBlacklist } from "@/core/features/favorites/search/favorites_blacklist";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";

export function buildFavoritesSearch(
  favoritesSearchIndex: FavoritesSearchIndex,
  partialFavoritesSearchOptions: Partial<FavoritesSearchOptions> = {}
): FavoritesSearch {
  return new FavoritesSearch({ options: buildFavoritesSearchOptions(partialFavoritesSearchOptions) }, {
    index: favoritesSearchIndex,
    favoritesBlacklist: new FavoritesBlacklist({ blacklistedTags: [], force: false }),
    randomSource: new MemoryRandomSource()
  });
}
