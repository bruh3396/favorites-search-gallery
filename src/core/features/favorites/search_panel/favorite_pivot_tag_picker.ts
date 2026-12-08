import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesService } from "@/core/features/favorites/favorites_service";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";

export interface FavoritePivotTagPickerConfiguration {
  readonly tagCategories: readonly TagCategory[];
  readonly maxTagCountPerCategory: number;
}

export interface FavoritePivotTagPickerDependencies {
  tagCategoryLookup: TagCategoryLookup;
  countFavoritesWithTag: FavoritesService["countFavoritesWithTag"];
}

export function pickFavoritePivotTags(
  favorite: Pick<Favorite, "tags">,
  favoritePivotTagPickerConfiguration: FavoritePivotTagPickerConfiguration,
  favoritePivotTagPickerDependencies: FavoritePivotTagPickerDependencies
): readonly string[] {
  const { tagCategoryLookup, countFavoritesWithTag } = favoritePivotTagPickerDependencies;
  const countedTags = [...favorite.tags]
    .map(tag => ({ tag, tagCategory: tagCategoryLookup(tag), favoriteCount: countFavoritesWithTag(tag) }))
    .sort((a, b) => (b.favoriteCount - a.favoriteCount) || a.tag.localeCompare(b.tag));
  return favoritePivotTagPickerConfiguration.tagCategories.flatMap(tagCategory => countedTags
    .filter(countedTag => countedTag.tagCategory === tagCategory)
    .slice(0, favoritePivotTagPickerConfiguration.maxTagCountPerCategory)
    .map(({ tag }) => tag));
}
