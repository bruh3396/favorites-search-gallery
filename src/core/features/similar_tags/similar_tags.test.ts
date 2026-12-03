import { AssociatedTermRanker, DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION } from "@/core/features/similar_tags/associated_term_ranker";
import { describe, expect, test } from "vitest";
import { Signal } from "@/core/utils/reactive/signal";
import { SimilarTags } from "@/core/features/similar_tags/similar_tags";
import { TagDictionary } from "@/core/domain/tag/tag_dictionary";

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

function createSimilarTags(tagDictionary: TagDictionary = (): "general" => "general"): SimilarTags<readonly string[]> {
  return new SimilarTags<readonly string[]>({
    matchDocs,
    associatedTermRanker: new AssociatedTermRanker<readonly string[]>(DEFAULT_ASSOCIATED_TERM_RANKER_CONFIGURATION, {
      getTerms: (doc): Iterable<string> => doc,
      countDocsWithTerm: (term): number => docs.filter(doc => doc.includes(term)).length
    }),
    tagDictionary,
    docCount: new Signal(docs.length)
  });
}

describe("SimilarTags", () => {
  test("ranks nothing before a term is added", () => {
    const similarTags = createSimilarTags();

    expect(similarTags.rankedTags.value).toEqual([]);
    expect(similarTags.query.value).toBe("");
  });

  describe("addTerm", () => {
    test("ranks the tags similar to the term", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      expect(similarTags.rankedTags.value).toEqual(["a_variant", "a_related"]);
    });

    test("ignores a term already added", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      similarTags.addTerm("a");
      expect(similarTags.terms.value).toEqual(["a"]);
    });

    test("unchecks the tags the new term covers", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      similarTags.toggleCheck("a_variant");
      similarTags.addTerm("*variant");
      expect(similarTags.checkedTags.value).toEqual(new Set());
    });

    test("ranks only tags of the first plain term's category", () => {
      const tagDictionary: TagDictionary = tagName => (tagName === "a_variant" ? "general" : "artist");
      const similarTags = createSimilarTags(tagDictionary);

      similarTags.addTerm("*missing*");
      similarTags.addTerm("a");
      expect(similarTags.rankedTags.value).toEqual(["a_related"]);
    });
  });

  describe("removeTerm", () => {
    test("ranks without the removed term", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      similarTags.removeTerm("a");
      expect(similarTags.rankedTags.value).toEqual([]);
    });
  });

  describe("toggleCheck", () => {
    test("adds a checked tag to the query and counts what it adds", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      similarTags.toggleCheck("a_variant");
      expect(similarTags.query.value).toBe("( a ~ a_variant )");
      expect(similarTags.matchedCount.value).toBe(35);
      expect(similarTags.addedCount.value).toBe(5);
    });

    test("removes a tag checked twice", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      similarTags.toggleCheck("a_variant");
      similarTags.toggleCheck("a_variant");
      expect(similarTags.query.value).toBe("a");
    });
  });

  describe("toggleAllChecks", () => {
    test("checks the given tags when none is checked", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      similarTags.toggleAllChecks(["a_variant"]);
      expect(similarTags.checkedTags.value).toEqual(new Set(["a_variant"]));
    });

    test("unchecks every tag when any is checked", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      similarTags.toggleCheck("a_related");
      similarTags.toggleAllChecks(["a_variant", "a_related"]);
      expect(similarTags.checkedTags.value).toEqual(new Set());
    });
  });

  describe("adoptCheckedTags", () => {
    test("moves the checked tags into the terms", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      similarTags.toggleCheck("a_variant");
      similarTags.adoptCheckedTags();
      expect(similarTags.terms.value).toEqual(["a", "a_variant"]);
      expect(similarTags.checkedTags.value).toEqual(new Set());
      expect(similarTags.query.value).toBe("( a ~ a_variant )");
    });
  });

  describe("describe", () => {
    test("lists the docs an unchecked tag would add", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      expect(similarTags.describe("a_variant")).toMatchObject({ tag: "a_variant", isChecked: false });
      expect(similarTags.describe("a_variant").addedDocs).toHaveLength(5);
      expect(similarTags.describe("a_related").addedDocs).toHaveLength(20);
    });

    test("lists the docs only a checked tag brings", () => {
      const similarTags = createSimilarTags();

      similarTags.addTerm("a");
      similarTags.toggleCheck("a_variant");
      similarTags.toggleCheck("a_related");
      expect(similarTags.describe("a_variant")).toMatchObject({ isChecked: true });
      expect(similarTags.describe("a_variant").addedDocs).toHaveLength(5);
      expect(similarTags.describe("a_related").addedDocs).toHaveLength(20);
    });
  });
});
