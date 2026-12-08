import { Metric } from "@/core/domain/search/metric";
import { SearchExpression } from "@/core/domain/search/expressions/search_expression";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TermGroup } from "@/core/domain/search/engines/term_group";
import { TermUpdate } from "@/core/domain/search/engines/term_update";

export interface SearchEngineDependencies<Doc> {
  getTerms: (doc: Doc) => Iterable<string>;
  getMetric: (doc: Doc, metric: Metric) => number;
  stringInterner: StringInterner;
}

export interface SearchEngine<Doc> {
  search(searchExpression: SearchExpression, candidateDocs?: readonly Doc[]): readonly Doc[];
  countDocs(): number;
  countDocsWithTerm(term: string): number;
  getAllTerms(): string[];
  getTermsStartingWith(prefix: string): string[];
  groupDocsByTerm(terms: Iterable<string>, docs: readonly Doc[]): readonly TermGroup<Doc>[];
  rebuild(docs: readonly Doc[]): void;
  add(docs: readonly Doc[]): void;
  update(termUpdates: readonly TermUpdate<Doc>[]): void;
}
