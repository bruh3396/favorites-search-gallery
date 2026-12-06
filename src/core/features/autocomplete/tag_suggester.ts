import { AutocompleteSuggestion } from "@/core/features/autocomplete/autocomplete_suggestion";
import { Suggester } from "@/core/features/autocomplete/suggester";
import { TagCategory } from "@/core/domain/tag/tag_category";

export const TagSuggesterClass = {
  artist: "fsg-TagSuggester-artist",
  character: "fsg-TagSuggester-character",
  copyright: "fsg-TagSuggester-copyright",
  metadata: "fsg-TagSuggester-metadata"
} as const;

export interface TagSuggesterConfiguration {
  readonly maxSuggestionCount: number;
}

export const DEFAULT_TAG_SUGGESTER_CONFIGURATION: TagSuggesterConfiguration = {
  maxSuggestionCount: 10
};

export interface TagSuggesterDependencies {
  getTagsStartingWith: (prefix: string) => readonly string[];
  countFavoritesWithTag: (tagName: string) => number;
  getTagCategory: (tagName: string) => TagCategory | undefined;
}

export class TagSuggester implements Suggester {
  constructor(
    private readonly configuration: TagSuggesterConfiguration,
    private readonly dependencies: TagSuggesterDependencies
  ) { }

  public suggest(prefix: string): readonly AutocompleteSuggestion[] {
    const { getTagsStartingWith, countFavoritesWithTag, getTagCategory } = this.dependencies;
    return getTagsStartingWith(prefix)
      .map(tagName => ({ tagName, count: countFavoritesWithTag(tagName) }))
      .toSorted((a, b) => b.count - a.count)
      .slice(0, this.configuration.maxSuggestionCount)
      .map(({ tagName, count }) => ({
        text: tagName,
        textClassName: findTextClassName(getTagCategory(tagName)),
        acceptedText: `${tagName} `,
        wildcardText: `*${tagName}* `,
        icon: "tag",
        detail: String(count)
      }));
  }
}

function findTextClassName(tagCategory: TagCategory | undefined): string | undefined {
  switch (tagCategory) {
    case "artist":
    case "character":
    case "copyright":
    case "metadata":
      return TagSuggesterClass[tagCategory];
    default:
      return undefined;
  }
}
