import { BitIndex } from "@/core/domain/search/engines/bit/indexes/bit_index";
import { BitSet } from "@/core/domain/search/engines/bit/posting/bitset";
import { Posting } from "@/core/domain/search/engines/bit/posting/posting";
import { TermGroup } from "@/core/domain/search/engines/term_group";

interface CountedTerm {
  readonly term: string;
  readonly posting: Posting;
  readonly count: number;
}

interface CandidateBitSets {
  readonly docBitSet: BitSet;
  readonly soloBitSet: BitSet;
  readonly usedBitSet: BitSet;
}

export class BitTermGrouper<Doc> {
  constructor(private readonly bitIndex: BitIndex<Doc>) { }

  public groupDocsByTerm(terms: Iterable<string>, docs: readonly Doc[]): readonly TermGroup<Doc>[] {
    const docBitSet = this.bitSetOf(docs);
    const countedTerms: CountedTerm[] = [];

    for (const term of terms) {
      const posting = this.bitIndex.findPosting(term);
      const count = posting?.countWithin(docBitSet) ?? 0;

      if (posting !== undefined && count > 0) {
        countedTerms.push({ term, posting, count });
      }
    }
    const soloBitSet = this.findSoloPositions(countedTerms, docBitSet);
    const usedBitSet = this.bitIndex.empty();
    const allDocs = this.bitIndex.allDocs();
    const representativeDocByTerm = new Map<string, Doc>();
    const sortedCountedTerms = countedTerms.toSorted((a, b) => a.count - b.count || a.term.localeCompare(b.term));

    for (const { term, posting } of sortedCountedTerms) {
      const position = this.pickRepresentativePosition(posting, { docBitSet, soloBitSet, usedBitSet });

      usedBitSet.set(position);
      representativeDocByTerm.set(term, allDocs[position]);
    }
    return countedTerms.map(({ term, count }) => ({ term, count, representativeDoc: representativeDocByTerm.get(term)! }));
  }

  private bitSetOf(docs: readonly Doc[]): BitSet {
    if (docs.length === this.bitIndex.size) {
      return this.bitIndex.universe();
    }
    const docBitSet = this.bitIndex.empty();

    for (const doc of docs) {
      const position = this.bitIndex.findPosition(doc);

      if (position !== undefined) {
        docBitSet.set(position);
      }
    }
    return docBitSet;
  }

  private findSoloPositions(countedTerms: readonly CountedTerm[], docBitSet: BitSet): BitSet {
    const seenOnceBitSet = this.bitIndex.empty();
    const seenTwiceBitSet = this.bitIndex.empty();

    for (const { posting } of countedTerms) {
      posting.markSeen(docBitSet, seenOnceBitSet, seenTwiceBitSet);
    }
    seenOnceBitSet.andNotInPlace(seenTwiceBitSet);
    return seenOnceBitSet;
  }

  private pickRepresentativePosition(posting: Posting, { docBitSet, soloBitSet, usedBitSet }: CandidateBitSets): number {
    return posting.firstWithin(soloBitSet, usedBitSet) ??
      posting.firstWithin(docBitSet, usedBitSet) ??
      posting.firstWithin(docBitSet)!;
  }
}
