import { TagCategory, isTagCategory } from "@/core/domain/tag/tag_category";
import { RULE34_URLS } from "@/adapters/rule34/client/rule34_urls";
import { RemoteTagCategories } from "@/core/boundary/ports/remote_tag_categories/remote_tag_categories";
import { Rule34Fetch } from "@/adapters/rule34/client/rule34_fetch";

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
    const suggestions: unknown = await response.json();
    const exactSuggestion: unknown = Array.isArray(suggestions) ? suggestions.find(suggestion => isExactSuggestion(suggestion, tagName)) : undefined;
    const tagCategory = isSuggestion(exactSuggestion) ? exactSuggestion.type : undefined;
    return isTagCategory(tagCategory) ? [[tagName, tagCategory]] : [];
  }
}

function isExactSuggestion(value: unknown, tagName: string): boolean {
  return isSuggestion(value) && value.value === tagName;
}

function isSuggestion(value: unknown): value is { value: unknown; type: unknown } {
  return typeof value === "object" && value !== null && "value" in value && "type" in value;
}
