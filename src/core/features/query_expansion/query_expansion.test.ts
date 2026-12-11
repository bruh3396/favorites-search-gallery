import { AssociatedTermRanker, DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION } from "@/core/features/query_expansion/associated_term_ranker";
import { describe, expect, test, vi } from "vitest";
import { QueryExpansion } from "@/core/features/query_expansion/query_expansion";
import { Signal } from "@/core/utils/reactive/signal";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";

const docs = [
  ...createDocs(20, ["a", "a_variant"]),
  ...createDocs(10, ["a", "a_related"]),
  ...createDocs(5, ["a_variant"]),
  ...createDocs(20, ["a_related"]),
  ...createDocs(235, ["unrelated"])
];

function createDocs(count: number, terms: readonly string[]): (readonly string[])[] {
  return Array.from({ length: count }, () => [...terms]);
}

function matchDocs(query: string): readonly (readonly string[])[] {
  const terms = query.startsWith("( ") ? query.slice(2, -2).split(" ~ ") : [query];
  const patterns = terms.map(term => new RegExp(`^${term.replaceAll("*", ".*")}$`));
  return docs.filter(doc => doc.some(docTerm => patterns.some(pattern => pattern.test(docTerm))));
}

function createQueryExpansion(
  tagCategoryLookup: TagCategoryLookup = (): "general" => "general",
  givenMatchDocs: (query: string) => readonly (readonly string[])[] = matchDocs
): QueryExpansion<readonly string[]> {
  return new QueryExpansion<readonly string[]>({
    matchDocs: givenMatchDocs,
    associatedTermRanker: new AssociatedTermRanker<readonly string[]>(DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION, {
      getTerms: (doc): Iterable<string> => doc,
      countDocsWithTerm: (term): number => docs.filter(doc => doc.includes(term)).length
    }),
    tagCategoryLookup,
    docCount: new Signal(docs.length)
  });
}

describe("QueryExpansion", () => {
  test("returns no candidates and an empty query before a seed term is added", () => {
    const queryExpansion = createQueryExpansion();

    expect(queryExpansion.candidates.value).toEqual([]);
    expect(queryExpansion.query.value).toBe("");
  });

  describe("addSeedTerm", () => {
    test("ranks the candidates associated with the seed term", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      expect(queryExpansion.candidates.value).toEqual(["a_variant", "a_related"]);
    });

    test("ignores a seed term already added", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.addSeedTerm("a");
      expect(queryExpansion.seedTerms.value).toEqual(["a"]);
    });

    test("drops the expansion terms the new seed term covers", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.toggleExpansionTerm("a_variant");
      queryExpansion.addSeedTerm("*variant");
      expect(queryExpansion.expansionTerms.value).toEqual(new Set());
    });

    test("ranks only candidates of the first plain seed term's category", () => {
      const tagCategoryLookup: TagCategoryLookup = tagName => (tagName === "a_variant" ? "general" : "artist");
      const queryExpansion = createQueryExpansion(tagCategoryLookup);

      queryExpansion.addSeedTerm("*missing*");
      queryExpansion.addSeedTerm("a");
      expect(queryExpansion.candidates.value).toEqual(["a_related"]);
    });
  });

  describe("removeSeedTerm", () => {
    test("ranks without the removed seed term", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.removeSeedTerm("a");
      expect(queryExpansion.candidates.value).toEqual([]);
    });

    test("drops the expansion terms no longer among the candidates", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.toggleExpansionTerm("a_variant");
      queryExpansion.removeSeedTerm("a");
      queryExpansion.addSeedTerm("unrelated");
      expect(queryExpansion.query.value).toBe("unrelated");
    });

    test("keeps the expansion terms still among the candidates", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.addSeedTerm("*missing*");
      queryExpansion.toggleExpansionTerm("a_variant");
      queryExpansion.removeSeedTerm("*missing*");
      expect(queryExpansion.expansionTerms.value).toEqual(new Set(["a_variant"]));
    });
  });

  describe("toggleExpansionTerm", () => {
    test("adds an expansion term to the query and counts what it adds", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.toggleExpansionTerm("a_variant");
      expect(queryExpansion.query.value).toBe("( a ~ a_variant )");
      expect(queryExpansion.matchedCount.value).toBe(35);
      expect(queryExpansion.addedCount.value).toBe(5);
    });

    test("counts without searching again", () => {
      const spiedMatchDocs = vi.fn(matchDocs);
      const queryExpansion = createQueryExpansion(undefined, spiedMatchDocs);

      queryExpansion.addSeedTerm("a");
      queryExpansion.candidates.value.forEach(term => queryExpansion.describeCandidate(term));
      const searchCount = spiedMatchDocs.mock.calls.length;

      queryExpansion.toggleExpansionTerm("a_variant");
      queryExpansion.toggleExpansionTerm("a_related");
      expect(queryExpansion.matchedCount.value).toBe(55);
      queryExpansion.candidates.value.forEach(term => queryExpansion.describeCandidate(term));
      expect(spiedMatchDocs).toHaveBeenCalledTimes(searchCount);
    });

    test("removes an expansion term toggled twice", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.toggleExpansionTerm("a_variant");
      queryExpansion.toggleExpansionTerm("a_variant");
      expect(queryExpansion.query.value).toBe("a");
    });
  });

  describe("toggleAllExpansionTerms", () => {
    test("adds the shown candidates when there are no expansion terms", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.toggleAllExpansionTerms(["a_variant"]);
      expect(queryExpansion.expansionTerms.value).toEqual(new Set(["a_variant"]));
    });

    test("removes every expansion term when there are any", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.toggleExpansionTerm("a_related");
      queryExpansion.toggleAllExpansionTerms(["a_variant", "a_related"]);
      expect(queryExpansion.expansionTerms.value).toEqual(new Set());
    });
  });

  describe("reseed", () => {
    test("moves the expansion terms into the seed terms", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.toggleExpansionTerm("a_variant");
      queryExpansion.reseed();
      expect(queryExpansion.seedTerms.value).toEqual(["a", "a_variant"]);
      expect(queryExpansion.expansionTerms.value).toEqual(new Set());
      expect(queryExpansion.query.value).toBe("( a ~ a_variant )");
    });
  });

  describe("reset", () => {
    test("clears the seed and expansion terms", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.toggleExpansionTerm("a_variant");
      queryExpansion.reset();
      expect([queryExpansion.seedTerms.value, queryExpansion.expansionTerms.value, queryExpansion.query.value]).toEqual([[], new Set(), ""]);
    });
  });

  describe("emptyReason", () => {
    test("gives no reason without seed terms or while there are candidates", () => {
      const queryExpansion = createQueryExpansion();
      const unseededEmptyReason = queryExpansion.emptyReason.value;

      queryExpansion.addSeedTerm("a");
      expect([unseededEmptyReason, queryExpansion.emptyReason.value]).toEqual([undefined, undefined]);
    });

    test("finds no matches when the seed terms match no docs", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("missing");
      expect(queryExpansion.emptyReason.value).toBe("noMatches");
    });

    test("finds too few when the seed terms match fewer docs than the minimum co-occurrence count", () => {
      const queryExpansion = createQueryExpansion(undefined, () => docs.slice(0, 2));

      queryExpansion.addSeedTerm("a");
      expect(queryExpansion.emptyReason.value).toBe("tooFew");
    });

    test("finds too broad when the seed terms match too many docs for any term to reach the minimum lift", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("unrelated");
      expect(queryExpansion.emptyReason.value).toBe("tooBroad");
    });

    test("finds no standouts when no term of the seed tag category ranks", () => {
      const queryExpansion = createQueryExpansion(tagName => (tagName === "a" ? "artist" : "general"));

      queryExpansion.addSeedTerm("a");
      expect(queryExpansion.emptyReason.value).toBe("noStandouts");
    });
  });

  describe("describeCandidate", () => {
    test("lists the docs a candidate would add", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      expect(queryExpansion.describeCandidate("a_variant")).toMatchObject({ term: "a_variant", isExpansionTerm: false });
      expect(queryExpansion.describeCandidate("a_variant").addedDocs).toHaveLength(5);
      expect(queryExpansion.describeCandidate("a_related").addedDocs).toHaveLength(20);
    });

    test("gives the candidate's tag category", () => {
      const tagCategoryLookup: TagCategoryLookup = tagName => (tagName === "a_related" ? "artist" : undefined);
      const queryExpansion = createQueryExpansion(tagCategoryLookup);

      queryExpansion.addSeedTerm("a");
      expect(queryExpansion.describeCandidate("a_related").category).toBe("artist");
      expect(queryExpansion.describeCandidate("a_variant").category).toBe("general");
    });

    test("lists the docs only an expansion term brings", () => {
      const queryExpansion = createQueryExpansion();

      queryExpansion.addSeedTerm("a");
      queryExpansion.toggleExpansionTerm("a_variant");
      queryExpansion.toggleExpansionTerm("a_related");
      expect(queryExpansion.describeCandidate("a_variant")).toMatchObject({ isExpansionTerm: true });
      expect(queryExpansion.describeCandidate("a_variant").addedDocs).toHaveLength(5);
      expect(queryExpansion.describeCandidate("a_related").addedDocs).toHaveLength(20);
    });
  });
});
