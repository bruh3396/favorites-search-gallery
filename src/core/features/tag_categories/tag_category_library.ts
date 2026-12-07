import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import { Milestone } from "@/core/utils/reactive/milestone";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";

export interface TagCategoryLibraryDependencies {
  localTagCategories: LocalTagCategories;
  remoteTagCategoryLookup: TagCategoryLookup;
}

export class TagCategoryLibrary {
  private readonly storedTagCategories = new Map<string, TagCategory>();
  private readonly loaded = new Milestone();

  constructor(private readonly dependencies: TagCategoryLibraryDependencies) { }

  public async load(): Promise<void> {
    try {
      for (const [tagName, tagCategory] of await this.dependencies.localTagCategories.getAll()) {
        if (!this.storedTagCategories.has(tagName)) {
          this.remember(tagName, tagCategory);
        }
      }
    } finally {
      this.loaded.reach();
    }
  }

  public get(tagName: string): TagCategory | undefined {
    return this.dependencies.remoteTagCategoryLookup(tagName) ?? this.storedTagCategories.get(tagName);
  }

  public async getMany(tagNames: readonly string[]): Promise<ReadonlyMap<string, TagCategory>> {
    await this.loaded.wait();
    return new Map(tagNames.flatMap(tagName => {
      const tagCategory = this.get(tagName);
      return tagCategory === undefined ? [] : [[tagName, tagCategory] as const];
    }));
  }

  public async save(tagCategories: ReadonlyMap<string, TagCategory>): Promise<void> {
    tagCategories.forEach((tagCategory, tagName) => this.remember(tagName, tagCategory));
    await this.dependencies.localTagCategories.setMany(tagCategories);
  }

  private remember(tagName: string, tagCategory: TagCategory): void {
    if (tagCategory === "general") {
      this.storedTagCategories.delete(tagName);
    } else {
      this.storedTagCategories.set(tagName, tagCategory);
    }
  }
}
