import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";

export interface PivotTagPickerConfiguration {
  readonly tagCategories: readonly TagCategory[];
  readonly maxTagCountPerCategory: number;
}

export const DEFAULT_PIVOT_TAG_PICKER_CONFIGURATION: PivotTagPickerConfiguration = {
  tagCategories: ["artist", "character", "copyright"],
  maxTagCountPerCategory: 3
};

export function pickPivotTags(
  rankedTags: Iterable<string>,
  pivotTagPickerConfiguration: PivotTagPickerConfiguration,
  tagCategoryLookup: TagCategoryLookup
): readonly string[] {
  const categorizedTags = [...rankedTags].map(tag => ({ tag, tagCategory: tagCategoryLookup(tag) }));
  return pivotTagPickerConfiguration.tagCategories.flatMap(tagCategory => categorizedTags
    .filter(categorizedTag => categorizedTag.tagCategory === tagCategory)
    .slice(0, pivotTagPickerConfiguration.maxTagCountPerCategory)
    .map(({ tag }) => tag));
}
