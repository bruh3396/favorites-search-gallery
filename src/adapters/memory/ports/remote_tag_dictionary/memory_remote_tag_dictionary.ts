import { RemoteTagDictionary } from "@/core/boundary/ports/remote_tag_dictionary/remote_tag_dictionary";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";

export class MemoryRemoteTagDictionary implements RemoteTagDictionary {
  constructor(private readonly tagCategoryByName: ReadonlyMap<string, TagCategory> = new Map()) { }

  public fetch(): Promise<TagCategoryLookup> {
    return Promise.resolve(tagName => this.tagCategoryByName.get(tagName));
  }
}
