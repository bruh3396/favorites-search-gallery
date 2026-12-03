import { LocalTagCategories } from "@/core/boundary/ports/local_tag_categories/local_tag_categories";
import { TagCategory } from "@/core/domain/tag/tag_category";

export class MemoryLocalTagCategories implements LocalTagCategories {
  private readonly tagCategories = new Map<string, TagCategory>();

  public getAll(): Promise<ReadonlyMap<string, TagCategory>> {
    return Promise.resolve(new Map(this.tagCategories));
  }

  public setMany(tagCategories: ReadonlyMap<string, TagCategory>): Promise<void> {
    tagCategories.forEach((category, tagName) => this.tagCategories.set(tagName, category));
    return Promise.resolve();
  }
}
