import { SearchTerm } from "@/core/domain/search/terms/search_term";
import { Tagged } from "@/core/domain/tag/tagged";

export class SearchQuery<Doc> {
  constructor(
    public readonly searchTerms: SearchTerm[] = [],
    public readonly orGroups: SearchTerm[][] = []
  ) { }

  public filter(items: (Doc & Tagged)[]): Doc[] {
    return items.filter(item => this.matchesAndTerms(item) && this.matchesOrGroups(item));
  }

  private matchesAndTerms(tagged: Tagged): boolean {
    return this.searchTerms.every(searchTerm => searchTerm.matches(tagged));
  }

  private matchesOrGroups(tagged: Tagged): boolean {
    return this.orGroups.every(searchTerms => searchTerms.some(searchTerm => searchTerm.matches(tagged)));
  }
}
