import { Readable, Signal, batch, computed } from "@/core/utils/reactive/signal";
import { AssociatedTermRanker } from "@/core/features/similar_tags/associated_term_ranker";
import { SimilarTag } from "@/core/features/similar_tags/similar_tag";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagDictionary } from "@/core/domain/tag/tag_dictionary";
import { buildOrGroup } from "@/core/domain/search/parsers/or_group_builder";
import { isWildcardTerm } from "@/core/domain/search/parsers/wildcard_term";

export interface SimilarTagsDependencies<Doc> {
  matchDocs: (query: string) => readonly Doc[];
  associatedTermRanker: Pick<AssociatedTermRanker<Doc>, "rank">;
  tagDictionary: TagDictionary;
  docCount: Readable<number>;
}

export class SimilarTags<Doc> {
  public readonly rankedTags: Readable<readonly string[]>;
  public readonly query: Readable<string>;
  public readonly matchedCount: Readable<number>;
  public readonly addedCount: Readable<number>;
  private readonly matchedDocs: Readable<readonly Doc[]>;
  private readonly queriedDocs: Readable<ReadonlySet<Doc>>;
  private readonly tagCategory: Readable<TagCategory>;
  readonly #terms = new Signal<readonly string[]>([]);
  readonly #checkedTags = new Signal<ReadonlySet<string>>(new Set());

  constructor(private readonly dependencies: SimilarTagsDependencies<Doc>) {
    this.matchedDocs = computed(() => this.match(this.#terms.value));
    this.tagCategory = computed(() => this.findTagCategory(this.#terms.value));
    this.rankedTags = computed(() => this.rank(this.matchedDocs.value, this.tagCategory.value));
    this.query = computed(() => buildOrGroup([...this.#terms.value, ...this.#checkedTags.value]));
    this.queriedDocs = computed(() => new Set(this.match([...this.#terms.value, ...this.#checkedTags.value])));
    this.matchedCount = computed(() => this.queriedDocs.value.size);
    this.addedCount = computed(() => this.queriedDocs.value.size - this.matchedDocs.value.length);
  }

  public get terms(): Readable<readonly string[]> {
    return this.#terms;
  }

  public get checkedTags(): Readable<ReadonlySet<string>> {
    return this.#checkedTags;
  }

  public addTerm(term: string): void {
    if (this.#terms.peek().includes(term)) {
      return;
    }
    batch(() => {
      this.#terms.value = [...this.#terms.peek(), term];
      const matchedDocs = new Set(this.matchedDocs.peek());
      const isCovered = (tag: string): boolean => this.match([tag]).every(doc => matchedDocs.has(doc));

      this.#checkedTags.value = new Set([...this.#checkedTags.peek()].filter(tag => !isCovered(tag)));
    });
  }

  public removeTerm(term: string): void {
    this.#terms.value = this.#terms.peek().filter(otherTerm => otherTerm !== term);
  }

  public toggleCheck(tag: string): void {
    const checkedTags = new Set(this.#checkedTags.peek());

    if (!checkedTags.delete(tag)) {
      checkedTags.add(tag);
    }
    this.#checkedTags.value = checkedTags;
  }

  public toggleAllChecks(shownTags: readonly string[]): void {
    this.#checkedTags.value = new Set(this.#checkedTags.peek().size > 0 ? [] : shownTags);
  }

  public adoptCheckedTags(): void {
    batch(() => {
      this.#terms.value = [...this.#terms.peek(), ...this.#checkedTags.peek()];
      this.#checkedTags.value = new Set();
    });
  }

  public describe(tag: string): SimilarTag<Doc> {
    const checkedTags = this.#checkedTags.value;
    const isChecked = checkedTags.has(tag);
    const otherTerms = [...this.#terms.value, ...[...checkedTags].filter(checkedTag => checkedTag !== tag)];
    const otherDocs = isChecked ? new Set(this.match(otherTerms)) : this.queriedDocs.value;
    return { tag, isChecked, addedDocs: this.match([tag]).filter(doc => !otherDocs.has(doc)) };
  }

  private match(terms: readonly string[]): readonly Doc[] {
    return terms.length === 0 ? [] : this.dependencies.matchDocs(buildOrGroup(terms));
  }

  private findTagCategory(terms: readonly string[]): TagCategory {
    const tag = terms.find(term => !isWildcardTerm(term));
    return (tag === undefined ? undefined : this.dependencies.tagDictionary(tag)) ?? "general";
  }

  private rank(matchedDocs: readonly Doc[], tagCategory: TagCategory): readonly string[] {
    const { associatedTermRanker, tagDictionary, docCount } = this.dependencies;

    if (matchedDocs.length === 0) {
      return [];
    }
    return associatedTermRanker.rank(matchedDocs, docCount.value, tag => tagDictionary(tag) === tagCategory);
  }
}
