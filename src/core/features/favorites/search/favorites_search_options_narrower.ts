import { FavoritesSearchOptions } from "@/core/features/favorites/search/favorites_search_options";

export function narrowFavoritesSearchOptions(favoritesSearchOptions: FavoritesSearchOptions, literals: readonly string[]): FavoritesSearchOptions {
  const query = favoritesSearchOptions.query.trim();
  const keptQuery = favoritesSearchOptions.isInverted && query !== "" ? `-( ${query} )` : query;
  return { ...favoritesSearchOptions, query: [keptQuery, ...literals].filter(part => part !== "").join(" "), isInverted: false };
}
