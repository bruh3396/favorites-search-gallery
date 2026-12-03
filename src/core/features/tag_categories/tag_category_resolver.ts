import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagDictionary } from "@/core/domain/tag/tag_dictionary";

export interface TagCategoryResolverDependencies {
  localTagCategories: Pick<LocalTagCategories, "getMany">;
  tagDictionary: TagDictionary;
}

export class TagCategoryResolver {
  constructor(private readonly dependencies: TagCategoryResolverDependencies) { }

  public resolveCommon(tagName: string): TagCategory | undefined {
    return this.dependencies.tagDictionary(tagName);
  }

  public async resolve(tagNames: readonly string[]): Promise<ReadonlyMap<string, TagCategory>> {
    const { tagDictionary, localTagCategories } = this.dependencies;
    const unlistedTagNames = tagNames.filter(tagName => tagDictionary(tagName) === undefined);
    const storedTagCategories = unlistedTagNames.length === 0 ? new Map<string, TagCategory>() : await localTagCategories.getMany(unlistedTagNames);
    return new Map(tagNames.flatMap(tagName => {
      const tagCategory = tagDictionary(tagName) ?? storedTagCategories.get(tagName);
      return tagCategory === undefined ? [] : [[tagName, tagCategory] as const];
    }));
  }
}
