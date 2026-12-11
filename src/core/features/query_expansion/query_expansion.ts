import { Readable, Signal, batch, computed } from "@/core/utils/reactive/signal";
import { AssociatedTermRanker } from "@/core/features/query_expansion/associated_term_ranker";
import { QueryExpansionCandidate } from "@/core/features/query_expansion/query_expansion_candidate";
import { QueryExpansionEmptyReason } from "@/core/features/query_expansion/query_expansion_empty_reason";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";
import { buildOrGroup } from "@/core/domain/search/syntax/builders/or_group_builder";
import { isWildcardTerm } from "@/core/domain/search/syntax/parsers/wildcard_term";

export interface QueryExpansionDependencies<Doc> {
  matchDocs: (query: string) => readonly Doc[];
  associatedTermRanker: Pick<AssociatedTermRanker<Doc>, "rank" | "canReachMinCoOccurrence" | "canReachMinLift">;
  tagCategoryLookup: TagCategoryLookup;
  docCount: Readable<number>;
}

export class QueryExpansion<Doc> {
  public readonly candidates: Readable<readonly string[]>;
  public readonly query: Readable<string>;
  public readonly matchedCount: Readable<number>;
  public readonly addedCount: Readable<number>;
  public readonly seedTagCategory: Readable<TagCategory>;
  public readonly emptyReason: Readable<QueryExpansionEmptyReason | undefined>;
  private readonly seedDocs: Readable<ReadonlySet<Doc>>;
  private readonly candidateDocs: Readable<ReadonlyMap<string, readonly Doc[]>>;
  private readonly expansionDocCounts: Readable<ReadonlyMap<Doc, number>>;
  private readonly matchedDocs: Readable<ReadonlySet<Doc>>;
  readonly #seedTerms = new Signal<readonly string[]>([]);
  readonly #expansionTerms = new Signal<ReadonlySet<string>>(new Set());

  constructor(private readonly dependencies: QueryExpansionDependencies<Doc>) {
    this.seedDocs = computed(() => new Set(this.match(this.#seedTerms.value)));
    this.seedTagCategory = computed(() => this.findSeedTagCategory(this.#seedTerms.value));
    this.candidates = computed(() => this.rankCandidates(this.seedDocs.value, this.seedTagCategory.value));
    this.candidateDocs = computed(() => new Map(this.candidates.value.map(term => [term, this.match([term])])));
    this.expansionDocCounts = computed(() => this.countExpansionDocs(this.#expansionTerms.value));
    this.matchedDocs = computed(() => new Set([...this.seedDocs.value, ...this.expansionDocCounts.value.keys()]));
    this.query = computed(() => buildOrGroup([...this.#seedTerms.value, ...this.#expansionTerms.value]));
    this.matchedCount = computed(() => this.matchedDocs.value.size);
    this.addedCount = computed(() => this.matchedDocs.value.size - this.seedDocs.value.size);
    this.emptyReason = computed(() => this.computeEmptyReason());
  }

  public get seedTerms(): Readable<readonly string[]> {
    return this.#seedTerms;
  }

  public get expansionTerms(): Readable<ReadonlySet<string>> {
    return this.#expansionTerms;
  }

  public addSeedTerm(term: string): void {
    if (this.#seedTerms.peek().includes(term)) {
      return;
    }
    batch(() => {
      this.#seedTerms.value = [...this.#seedTerms.peek(), term];
      const seedDocs = this.seedDocs.peek();
      const isCovered = (expansionTerm: string): boolean => this.match([expansionTerm]).every(doc => seedDocs.has(doc));

      this.#expansionTerms.value = new Set([...this.#expansionTerms.peek()].filter(expansionTerm => !isCovered(expansionTerm)));
    });
  }

  public removeSeedTerm(term: string): void {
    batch(() => {
      this.#seedTerms.value = this.#seedTerms.peek().filter(seedTerm => seedTerm !== term);
      const candidates = new Set(this.candidates.peek());

      this.#expansionTerms.value = new Set([...this.#expansionTerms.peek()].filter(expansionTerm => candidates.has(expansionTerm)));
    });
  }

  public toggleExpansionTerm(term: string): void {
    const expansionTerms = new Set(this.#expansionTerms.peek());

    if (!expansionTerms.delete(term)) {
      expansionTerms.add(term);
    }
    this.#expansionTerms.value = expansionTerms;
  }

  public toggleAllExpansionTerms(shownCandidates: readonly string[]): void {
    this.#expansionTerms.value = new Set(this.#expansionTerms.peek().size > 0 ? [] : shownCandidates);
  }

  public reseed(): void {
    batch(() => {
      this.#seedTerms.value = [...this.#seedTerms.peek(), ...this.#expansionTerms.peek()];
      this.#expansionTerms.value = new Set();
    });
  }

  public reset(): void {
    batch(() => {
      this.#seedTerms.value = [];
      this.#expansionTerms.value = new Set();
    });
  }

  public describeCandidate(term: string): QueryExpansionCandidate<Doc> {
    const isExpansionTerm = this.#expansionTerms.value.has(term);
    const addedDocs = this.findTermDocs(term).filter(doc => this.isAddedBy(doc, { isExpansionTerm }));
    return { term, category: this.findCategory(term), isExpansionTerm, addedDocs };
  }

  private isAddedBy(doc: Doc, { isExpansionTerm }: { readonly isExpansionTerm: boolean }): boolean {
    if (isExpansionTerm) {
      return !this.seedDocs.value.has(doc) && this.expansionDocCounts.value.get(doc) === 1;
    }
    return !this.matchedDocs.value.has(doc);
  }

  private match(terms: readonly string[]): readonly Doc[] {
    return terms.length === 0 ? [] : this.dependencies.matchDocs(buildOrGroup(terms));
  }

  private findTermDocs(term: string): readonly Doc[] {
    return this.candidateDocs.value.get(term) ?? this.match([term]);
  }

  private countExpansionDocs(expansionTerms: ReadonlySet<string>): ReadonlyMap<Doc, number> {
    const expansionDocCounts = new Map<Doc, number>();

    for (const expansionTerm of expansionTerms) {
      for (const doc of this.findTermDocs(expansionTerm)) {
        expansionDocCounts.set(doc, (expansionDocCounts.get(doc) ?? 0) + 1);
      }
    }
    return expansionDocCounts;
  }

  private findCategory(tag: string): TagCategory {
    return this.dependencies.tagCategoryLookup(tag) ?? "general";
  }

  private findSeedTagCategory(seedTerms: readonly string[]): TagCategory {
    const tag = seedTerms.find(term => !isWildcardTerm(term));
    return tag === undefined ? "general" : this.findCategory(tag);
  }

  private computeEmptyReason(): QueryExpansionEmptyReason | undefined {
    const { associatedTermRanker, docCount } = this.dependencies;
    const seedDocCount = this.seedDocs.value.size;

    if (this.#seedTerms.value.length === 0 || this.candidates.value.length > 0) {
      return undefined;
    }

    if (seedDocCount === 0) {
      return "noMatches";
    }

    if (associatedTermRanker.canReachMinCoOccurrence(seedDocCount)) {
      return associatedTermRanker.canReachMinLift(seedDocCount, docCount.value) ? "noStandouts" : "tooBroad";
    }
    return "tooFew";
  }

  private rankCandidates(seedDocs: ReadonlySet<Doc>, seedTagCategory: TagCategory): readonly string[] {
    const { associatedTermRanker, docCount } = this.dependencies;

    if (seedDocs.size === 0) {
      return [];
    }
    return associatedTermRanker.rank([...seedDocs], docCount.value, tag => this.findCategory(tag) === seedTagCategory);
  }
}
