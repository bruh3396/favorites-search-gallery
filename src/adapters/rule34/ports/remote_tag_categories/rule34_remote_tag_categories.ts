import { RULE34_URLS } from "@/adapters/rule34/client/rule34_urls";
import { RemoteTagCategories } from "@/core/boundary/ports/remote_tag_categories/remote_tag_categories";
import { Rule34Fetch } from "@/adapters/rule34/client/rule34_fetch";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { parseRule34Autocomplete } from "@/adapters/rule34/client/rule34_autocomplete_parser";

export interface Rule34RemoteTagCategoriesDependencies {
  fetch: Rule34Fetch;
}

export class Rule34RemoteTagCategories implements RemoteTagCategories {
  constructor(private readonly dependencies: Rule34RemoteTagCategoriesDependencies) { }

  public async fetch(tagNames: readonly string[]): Promise<ReadonlyMap<string, TagCategory>> {
    const settled = await Promise.allSettled(tagNames.map(tagName => this.fetchCategory(tagName)));
    return new Map(settled.flatMap(result => (result.status === "fulfilled" ? result.value : [])));
  }

  private async fetchCategory(tagName: string): Promise<[string, TagCategory][]> {
    const response = await this.dependencies.fetch(RULE34_URLS.autocomplete(tagName));
    const remoteTagSuggestions = parseRule34Autocomplete(await response.json());
    const tagCategory = remoteTagSuggestions.find(remoteTagSuggestion => remoteTagSuggestion.tagName === tagName)?.tagCategory;
    return tagCategory === undefined ? [] : [[tagName, tagCategory]];
  }
}
