import { InvertedIndex } from "@/core/domain/search/engines/set/indexes/inverted_index";
import { PositionIndex } from "@/core/domain/search/engines/set/indexes/position_index";
import { TermGroup } from "@/core/domain/search/engines/term_group";

export class SetTermGrouper<Doc> {
  constructor(private readonly invertedIndex: InvertedIndex<Doc>, private readonly positionIndex: PositionIndex<Doc>) { }

  public groupDocsByTerm(terms: Iterable<string>, docs: readonly Doc[]): readonly TermGroup<Doc>[] {
    const sortedDocs = this.positionIndex.sort(docs);
    const docsByTerm = new Map<string, readonly Doc[]>();
    const termCountByDoc = new Map<Doc, number>();

    for (const term of terms) {
      const indexedTermDocs = this.invertedIndex.docsForTerm(term) ?? new Set<Doc>();
      const termDocs = sortedDocs.filter(doc => indexedTermDocs.has(doc));

      if (termDocs.length === 0) {
        continue;
      }
      docsByTerm.set(term, termDocs);

      for (const doc of termDocs) {
        termCountByDoc.set(doc, (termCountByDoc.get(doc) ?? 0) + 1);
      }
    }
    const sortedDocsByTerm = [...docsByTerm].sort(([aTerm, aDocs], [bTerm, bDocs]) => aDocs.length - bDocs.length || aTerm.localeCompare(bTerm));
    const representativeDocByTerm = new Map<string, Doc>();
    const representativeDocs = new Set<Doc>();

    for (const [term, termDocs] of sortedDocsByTerm) {
      const representativeDoc =
        termDocs.find(doc => !representativeDocs.has(doc) && termCountByDoc.get(doc) === 1) ??
        termDocs.find(doc => !representativeDocs.has(doc)) ??
        termDocs[0];

      representativeDocByTerm.set(term, representativeDoc);
      representativeDocs.add(representativeDoc);
    }
    return [...docsByTerm].map(([term, termDocs]) => ({ term, count: termDocs.length, representativeDoc: representativeDocByTerm.get(term)! }));
  }
}
