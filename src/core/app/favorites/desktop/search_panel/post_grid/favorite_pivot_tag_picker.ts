import { PivotTagPickerConfiguration, pickPivotTags } from "@/core/domain/tag/pivot_tag_picker";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";

export interface FavoritePivotTagPickerDependencies {
  tagCategoryLookup: TagCategoryLookup;
  countFavoritesWithTag: FavoritesService["countFavoritesWithTag"];
}

export function pickFavoritePivotTags(
  favorite: Pick<Favorite, "tags">,
  pivotTagPickerConfiguration: PivotTagPickerConfiguration,
  favoritePivotTagPickerDependencies: FavoritePivotTagPickerDependencies
): readonly string[] {
  const { tagCategoryLookup, countFavoritesWithTag } = favoritePivotTagPickerDependencies;
  const rankedTags = [...favorite.tags]
    .map(tag => ({ tag, favoriteCount: countFavoritesWithTag(tag) }))
    .sort((a, b) => (b.favoriteCount - a.favoriteCount) || a.tag.localeCompare(b.tag))
    .map(({ tag }) => tag);
  return pickPivotTags(rankedTags, pivotTagPickerConfiguration, tagCategoryLookup);
}
