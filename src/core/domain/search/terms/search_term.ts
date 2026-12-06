import { ParsedTerm } from "@/core/domain/search/terms/parsed_term";
import { Tagged } from "@/core/domain/tag/tagged";

export abstract class SearchTerm {
  public readonly value: string;
  public readonly isNegated: boolean;
  public matches: (tagged: Tagged) => boolean;
  protected abstract readonly baseCost: number;

  constructor({ value, isNegated }: ParsedTerm) {
    this.value = value;
    this.isNegated = isNegated;
    this.matches = isNegated ? this.matchesNegated : this.matchesPositive;
  }

  public get cost(): number {
    return this.isNegated ? this.baseCost + 1 : this.baseCost;
  }

  public get literal(): string {
    return this.isNegated ? `-${this.value}` : this.value;
  }

  protected abstract matchesPositive(tagged: Tagged): boolean;
  protected abstract matchesNegated(tagged: Tagged): boolean;
}
