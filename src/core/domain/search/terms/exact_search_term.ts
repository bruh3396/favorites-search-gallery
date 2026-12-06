import { SearchTerm } from "@/core/domain/search/terms/search_term";
import { Tagged } from "@/core/domain/tag/tagged";

export class ExactSearchTerm extends SearchTerm {
  protected override readonly baseCost: number = 0;

  protected matchesPositive(tagged: Tagged): boolean {
    return tagged.tags.has(this.value);
  }

  protected matchesNegated(tagged: Tagged): boolean {
    return !tagged.tags.has(this.value);
  }
}
