import { TAG_CATEGORIES, TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";
import { TagCategoryPartition } from "@/core/domain/tag/tag_category_partition";

const PARTITION_ORDER = TAG_CATEGORIES.filter((category): category is Exclude<TagCategory, "unknown"> => category !== "unknown");

export function partitionTagsByCategory(
  tags: readonly string[],
  tagCategoryLookup: TagCategoryLookup,
  compareTags: (a: string, b: string) => number
): TagCategoryPartition {
  const tagsByCategory = Map.groupBy(tags, tag => toPartitionCategory(tagCategoryLookup(tag)));
  return new Map(PARTITION_ORDER.flatMap(category => {
    const categoryTags = tagsByCategory.get(category);
    return categoryTags === undefined ? [] : [[category, categoryTags.toSorted(compareTags)] as const];
  }));
}

function toPartitionCategory(tagCategory: TagCategory | undefined): Exclude<TagCategory, "unknown"> {
  return tagCategory === undefined || tagCategory === "unknown" ? "general" : tagCategory;
}
