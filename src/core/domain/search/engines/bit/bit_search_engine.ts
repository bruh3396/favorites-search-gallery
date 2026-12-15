import { SearchEngine, SearchEngineDependencies } from "@/core/domain/search/engines/search_engine";
import { BitEvaluator } from "@/core/domain/search/engines/bit/logic/bit_evaluator";
import { BitIndex } from "@/core/domain/search/engines/bit/indexes/bit_index";
import { BitMetricIndex } from "@/core/domain/search/engines/bit/indexes/bit_metric_index";
import { BitTermGrouper } from "@/core/domain/search/engines/bit/logic/bit_term_grouper";
import { PostingResolver } from "@/core/domain/search/engines/bit/resolution/posting_resolver";
import { SearchExpression } from "@/core/domain/search/expressions/search_expression";
import { TermGroup } from "@/core/domain/search/engines/term_group";
import { TermUpdate } from "@/core/domain/search/engines/term_update";
import { WildcardPostingResolver } from "@/core/domain/search/engines/bit/resolution/wildcard_posting_resolver";

export class BitSearchEngine<Doc> implements SearchEngine<Doc> {
  private readonly index: BitIndex<Doc>;
  private readonly evaluator: BitEvaluator<Doc>;
  private readonly metricIndex: BitMetricIndex<Doc>;
  private readonly wildcardPostingResolver: WildcardPostingResolver<Doc>;
  private readonly termGrouper: BitTermGrouper<Doc>;

  constructor({ getTerms, getMetric, stringInterner }: SearchEngineDependencies<Doc>, docs: readonly Doc[] = []) {
    this.index = new BitIndex<Doc>({ getTerms, stringInterner });
    this.metricIndex = new BitMetricIndex<Doc>(getMetric);
    this.wildcardPostingResolver = new WildcardPostingResolver({ bitIndex: this.index, stringInterner });
    this.evaluator = new BitEvaluator(this.index, new PostingResolver(this.index, this.metricIndex, this.wildcardPostingResolver));
    this.termGrouper = new BitTermGrouper(this.index);
    this.rebuild(docs);
  }

  public search(searchExpression: SearchExpression, candidateDocs?: readonly Doc[]): readonly Doc[] {
    const matchedDocs = this.evaluator.evaluate(searchExpression);

    if (candidateDocs === undefined || candidateDocs.length === this.index.size) {
      return matchedDocs;
    }
    const candidateSet = new Set(candidateDocs);
    return matchedDocs.filter(doc => candidateSet.has(doc));
  }

  public countDocs(): number {
    return this.index.size;
  }

  public countDocsWithTerm(term: string): number {
    return this.index.findPosting(term)?.cardinality ?? 0;
  }

  public groupDocsByTerm(terms: Iterable<string>, docs: readonly Doc[]): readonly TermGroup<Doc>[] {
    return this.termGrouper.groupDocsByTerm(terms, docs);
  }

  public getAllTerms(): string[] {
    return this.index.indexedTerms();
  }

  public getTermsStartingWith(prefix: string): string[] {
    return this.wildcardPostingResolver.getTermsStartingWith(prefix);
  }

  public rebuild(docs: readonly Doc[]): void {
    this.index.build(docs);
    this.metricIndex.build(this.index.width, this.index.allDocs());
    this.wildcardPostingResolver.index(this.index.indexedTerms());
  }

  public add(docs: readonly Doc[]): void {
    this.index.add(docs).forEach(term => this.wildcardPostingResolver.add(term));
    this.metricIndex.build(this.index.width, this.index.allDocs());
  }

  public update(termUpdates: readonly TermUpdate<Doc>[]): void {
    const { added, removed } = this.index.update(termUpdates);

    added.forEach(term => this.wildcardPostingResolver.add(term));
    removed.forEach(term => this.wildcardPostingResolver.remove(term));
    this.metricIndex.build(this.index.width, this.index.allDocs());
  }
}
