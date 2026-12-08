import { AssociatedTermRanker, AssociatedTermRankerConfiguration, DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION } from "@/core/features/query_expansion/associated_term_ranker";
import { describe, expect, test } from "vitest";

const docs = [
  ...createDocs(20, ["a", "a_variant"]),
  ...createDocs(10, ["a", "a_related"]),
  ...createDocs(5, ["a_variant"]),
  ...createDocs(20, ["a_related"]),
  ...createDocs(235, ["unrelated"])
];
const matchedDocs = docs.filter(doc => doc.includes("a"));

function createDocs(count: number, terms: readonly string[]): (readonly string[])[] {
  return Array.from({ length: count }, () => terms);
}

function createAssociatedTermRanker(configuration: AssociatedTermRankerConfiguration): AssociatedTermRanker<readonly string[]> {
  return new AssociatedTermRanker<readonly string[]>(configuration, {
    getTerms: (doc): Iterable<string> => doc,
    countDocsWithTerm: (term): number => docs.filter(doc => doc.includes(term)).length
  });
}

function rankA(
  partialAssociatedTermRankerConfiguration: Partial<AssociatedTermRankerConfiguration> = {},
  acceptsTerm: (term: string) => boolean = (): boolean => true
): readonly string[] {
  const associatedTermRanker = createAssociatedTermRanker({ ...DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION, ...partialAssociatedTermRankerConfiguration });
  return associatedTermRanker.rank(matchedDocs, docs.length, acceptsTerm);
}

describe("AssociatedTermRanker", () => {
  describe("rank", () => {
    test("ranks the term most tied to the matched docs first", () => {
      expect(rankA()).toEqual(["a_variant", "a_related"]);
    });

    test("drops terms that every matched doc already covers", () => {
      expect(rankA()).not.toContain("a");
    });

    test("drops terms that never appear in the matched docs", () => {
      expect(rankA()).not.toContain("unrelated");
    });

    test("drops terms the caller does not accept", () => {
      expect(rankA({}, term => term !== "a_related")).toEqual(["a_variant"]);
    });

    test("drops terms below the minimum co-occurrence count", () => {
      expect(rankA({ minCoOccurrenceCount: 11 })).toEqual(["a_variant"]);
    });

    test("drops terms below the minimum lift", () => {
      expect(rankA({ minLift: 4 })).toEqual(["a_variant"]);
    });

    test("keeps terms too rare to score by NPMI", () => {
      expect(rankA({ minNpmiCoOccurrenceCount: 11 })).toEqual(["a_variant", "a_related"]);
    });

    test("returns at most the pool size", () => {
      expect(rankA({ poolSize: 1 })).toEqual(["a_variant"]);
    });

    test("returns nothing when nothing is matched", () => {
      expect(new AssociatedTermRanker<readonly string[]>(DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION, {
        getTerms: (doc): Iterable<string> => doc,
        countDocsWithTerm: (): number => 0
      }).rank([], docs.length, () => true)).toEqual([]);
    });
  });

  describe("canReachMinCoOccurrence", () => {
    test("reaches it from the minimum co-occurrence count of matched docs", () => {
      const associatedTermRanker = createAssociatedTermRanker({ ...DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION, minCoOccurrenceCount: 3 });

      expect([2, 3].map(matchedCount => associatedTermRanker.canReachMinCoOccurrence(matchedCount))).toEqual([false, true]);
    });
  });

  describe("canReachMinLift", () => {
    test("reaches it only while the matched docs are under the doc count divided by the minimum lift", () => {
      const associatedTermRanker = createAssociatedTermRanker({ ...DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION, minLift: 3 });

      expect([33, 34].map(matchedCount => associatedTermRanker.canReachMinLift(matchedCount, 100))).toEqual([true, false]);
    });
  });
});
