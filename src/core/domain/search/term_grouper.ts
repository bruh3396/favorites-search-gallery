interface TermGroup<Doc> {
  readonly term: string;
  readonly count: number;
  readonly representativeDoc: Doc;
}

export function groupByTerm<Doc>(
  docs: readonly Doc[],
  terms: Iterable<string>,
  getDocsWithTerm: (term: string) => readonly Doc[]
): readonly TermGroup<Doc>[] {
  const positionByDoc = new Map(docs.map((doc, position) => [doc, position]));
  const docsByTerm = new Map<string, readonly Doc[]>();
  const termCountByDoc = new Map<Doc, number>();

  for (const term of terms) {
    const termDocs = getDocsWithTerm(term)
      .filter(doc => positionByDoc.has(doc))
      .sort((a, b) => (positionByDoc.get(a) ?? 0) - (positionByDoc.get(b) ?? 0));

    if (termDocs.length === 0) {
      continue;
    }
    docsByTerm.set(term, termDocs);

    for (const doc of termDocs) {
      termCountByDoc.set(doc, (termCountByDoc.get(doc) ?? 0) + 1);
    }
  }
  const sortedDocsByTerm = [...docsByTerm].sort(([aTerm, aDocs], [bTerm, bDocs]) => aDocs.length - bDocs.length || aTerm.localeCompare(bTerm));
  const representativeDocs = new Set<Doc>();
  return sortedDocsByTerm.map(([term, termDocs]) => {
    const representativeDoc =
      termDocs.find(doc => !representativeDocs.has(doc) && termCountByDoc.get(doc) === 1) ??
      termDocs.find(doc => !representativeDocs.has(doc)) ??
      termDocs[0];

    representativeDocs.add(representativeDoc);
    return { term, count: termDocs.length, representativeDoc };
  });
}
