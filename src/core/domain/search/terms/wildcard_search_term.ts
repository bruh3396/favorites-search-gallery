import { ParsedTerm } from "@/core/domain/search/terms/parsed_term";
import { SearchTerm } from "@/core/domain/search/terms/search_term";
import { Tagged } from "@/core/domain/tag/tagged";
import { WildcardMatchType } from "@/core/domain/search/terms/wildcard_match_type";
import { WildcardPattern } from "@/core/domain/search/terms/wildcard_pattern";
import { WildcardResolutionInputs } from "@/core/domain/search/terms/wildcard_resolution_inputs";

export class WildcardSearchTerm extends SearchTerm {
  public readonly matchType: WildcardMatchType;
  protected override readonly baseCost: number;
  private readonly regex: RegExp;
  private readonly prefix: string;
  private readonly substring: string;

  constructor(parsedTerm: ParsedTerm, { matchType: wildcardMatchType, regex }: WildcardPattern) {
    super(parsedTerm);
    this.baseCost = wildcardMatchType;
    this.matchType = wildcardMatchType;
    this.regex = regex;
    this.prefix = parsedTerm.value.slice(0, -1);
    this.substring = parsedTerm.value.slice(1, -1);
  }

  public get resolutionInputs(): WildcardResolutionInputs {
    return {
      matchType: this.matchType,
      fragment: this.fragment(),
      fragments: this.value.split("*").filter(fragment => fragment !== ""),
      regex: this.regex
    };
  }

  protected override matchesPositive(tagged: Tagged): boolean {
    switch (this.matchType) {
      case WildcardMatchType.Prefix: return this.matchesPrefix(tagged);
      case WildcardMatchType.Substring: return this.matchesSubstring(tagged);
      default: return this.matchesRegex(tagged);
    }
  }

  protected override matchesNegated(tagged: Tagged): boolean {
    return !this.matchesPositive(tagged);
  }

  private fragment(): string {
    switch (this.matchType) {
      case WildcardMatchType.Prefix: return this.prefix;
      case WildcardMatchType.Suffix: return this.value.slice(1);
      case WildcardMatchType.Substring: return this.substring;
      default: return "";
    }
  }

  private matchesPrefix(tagged: Tagged): boolean {
    for (const tag of tagged.tags.values()) {
      if (tag.startsWith(this.prefix)) {
        return true;
      }

      if (this.prefix < tag) {
        break;
      }
    }
    return false;
  }

  private matchesSubstring(tagged: Tagged): boolean {
    for (const tag of tagged.tags.values()) {
      if (tag.includes(this.substring)) {
        return true;
      }
    }
    return false;
  }

  private matchesRegex(tagged: Tagged): boolean {
    for (const tag of tagged.tags.values()) {
      if (this.regex.test(tag)) {
        return true;
      }
    }
    return false;
  }
}
