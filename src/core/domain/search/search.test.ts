import { describe, expect, test } from "vitest";
import { BitSearchEngine } from "@/core/domain/search/engines/bit/bit_search_engine";
import { FRUIT_CORPUS } from "@/core/domain/search/testing/fruit_corpus";
import { Metric } from "@/core/domain/search/metric";
import { SEARCH_CASES } from "@/core/domain/search/testing/search_cases";
import { SearchCaseGroup } from "@/core/domain/search/testing/search_case_group";
import { SearchEngine } from "@/core/domain/search/engines/search_engine";
import { SearchExpression } from "@/core/domain/search/expressions/search_expression";
import { SetSearchEngine } from "@/core/domain/search/engines/set/set_search_engine";
import { StringInterner } from "@/core/utils/string/string_interner";
import { Tagged } from "@/core/domain/tag/tagged";
import { parseSearchExpression } from "@/core/domain/search/syntax/parsers/search_expression_parser";
import { parseSearchQuery } from "@/core/domain/search/syntax/parsers/search_query_parser";

type Doc = Tagged & { name: string; getMetric?: (metric: Metric) => number };
type Searcher = (query: string, docs: Doc[]) => string[];

const getMetric = (doc: Doc, metric: Metric): number => doc.getMetric?.(metric) ?? 0;
const getTerms = (doc: Doc): Iterable<string> => doc.tags;
const getName = (doc: Doc): string => doc.name;

function searchWithEngine(searchEngine: SearchEngine<Doc>, query: string, docs: Doc[]): string[] {
  let searchExpression: SearchExpression;

  try {
    searchExpression = parseSearchExpression(query);
  } catch {
    return [];
  }
  return searchEngine.search(searchExpression, docs).map(getName);
}

function createDoc(name: string, ...tags: string[]): Doc {
  return { name, tags: new Set(tags) };
}

const engines: { name: string; createEngine: (docs: Doc[]) => SearchEngine<Doc> }[] = [
  { name: "SetSearchEngine", createEngine: docs => new SetSearchEngine<Doc>({ getTerms, getMetric, stringInterner: new StringInterner() }, docs) },
  { name: "BitSearchEngine", createEngine: docs => new BitSearchEngine<Doc>({ getTerms, getMetric, stringInterner: new StringInterner() }, docs) }
];

for (const { name, createEngine } of engines) {
  describe(name, () => {
    describe("countDocsWithTerm", () => {
      test("counts the docs carrying a term", () => {
        const searchEngine = createEngine([createDoc("a", "apple"), createDoc("b", "apple", "banana")]);

        expect(["apple", "banana", "ghost"].map(term => searchEngine.countDocsWithTerm(term))).toEqual([2, 1, 0]);
      });

      test("follows added and corrected docs", () => {
        const doc = createDoc("a", "apple");
        const searchEngine = createEngine([doc]);

        searchEngine.add([createDoc("b", "apple")]);
        searchEngine.update([{ doc, oldTerms: new Set(["apple"]), newTerms: new Set(["banana"]) }]);
        expect([searchEngine.countDocsWithTerm("apple"), searchEngine.countDocsWithTerm("banana")]).toEqual([1, 1]);
      });
    });

    describe("groupDocsByTerm", () => {
      const group = (searchEngine: SearchEngine<Doc>, terms: string[], docs: readonly Doc[]): [string, number, string][] => searchEngine
        .groupDocsByTerm(terms, docs)
        .map(({ term, count, representativeDoc }) => [term, count, representativeDoc.name]);

      test("prefers a doc carrying no other grouped term", () => {
        const docs = [createDoc("together", "apple", "banana"), createDoc("apple alone", "apple"), createDoc("banana alone", "banana")];

        expect(group(createEngine(docs), ["apple", "banana"], docs)).toEqual([["apple", 2, "apple alone"], ["banana", 2, "banana alone"]]);
      });

      test("avoids repeating a representative while another doc is left", () => {
        const docs = [createDoc("first", "apple", "banana"), createDoc("second", "apple", "banana")];

        expect(group(createEngine(docs), ["apple", "banana"], docs)).toEqual([["apple", 2, "first"], ["banana", 2, "second"]]);
      });

      test("repeats a representative when no other doc is left", () => {
        const docs = [createDoc("together", "apple", "banana")];

        expect(group(createEngine(docs), ["apple", "banana"], docs)).toEqual([["apple", 1, "together"], ["banana", 1, "together"]]);
      });

      test("lets the term with the fewest docs pick first, returning terms in the given order", () => {
        const docs = [createDoc("trio", "apple", "banana", "cherry"), createDoc("pair", "apple", "cherry")];

        expect(group(createEngine(docs), ["apple", "banana", "cherry"], docs)).toEqual([["apple", 2, "pair"], ["banana", 1, "trio"], ["cherry", 2, "trio"]]);
      });

      test("picks representatives in index order, whatever the order of the given docs", () => {
        const docs = [createDoc("older", "apple"), createDoc("newer", "apple")];

        expect(group(createEngine(docs), ["apple"], docs.toReversed())).toEqual([["apple", 2, "older"]]);
      });

      test("counts only the given docs and skips terms left with none", () => {
        const givenDoc = createDoc("given", "apple");
        const searchEngine = createEngine([givenDoc, createDoc("elsewhere", "apple", "banana")]);

        expect(group(searchEngine, ["apple", "banana"], [givenDoc])).toEqual([["apple", 1, "given"]]);
      });

      test("ignores terms that are not grouped when telling whether a doc carries another", () => {
        const docs = [createDoc("with an ungrouped term", "apple", "leaf"), createDoc("plain", "apple")];

        expect(group(createEngine(docs), ["apple"], docs)).toEqual([["apple", 2, "with an ungrouped term"]]);
      });

      test("breaks a tie in doc count by term name", () => {
        const docs = [createDoc("first", "apple", "cherry"), createDoc("second", "apple", "cherry")];

        expect(group(createEngine(docs), ["cherry", "apple"], docs)).toEqual([["cherry", 2, "second"], ["apple", 2, "first"]]);
      });

      test("returns nothing for no docs", () => {
        expect(group(createEngine([createDoc("elsewhere", "apple")]), ["apple"], [])).toEqual([]);
      });

      test("follows added docs", () => {
        const doc = createDoc("a", "apple");
        const searchEngine = createEngine([doc]);
        const addedDoc = createDoc("b", "banana");

        searchEngine.add([addedDoc]);
        expect(group(searchEngine, ["apple", "banana"], [doc, addedDoc])).toEqual([["apple", 1, "a"], ["banana", 1, "b"]]);
      });
    });

    describe("getAllTerms", () => {
      test("lists every indexed term once", () => {
        const searchEngine = createEngine([createDoc("a", "apple"), createDoc("b", "apple", "banana")]);

        expect(searchEngine.getAllTerms().toSorted()).toEqual(["apple", "banana"]);
      });

      test("follows added and corrected docs", () => {
        const doc = createDoc("a", "apple");
        const searchEngine = createEngine([doc]);

        searchEngine.add([createDoc("b", "cherry")]);
        searchEngine.update([{ doc, oldTerms: new Set(["apple"]), newTerms: new Set(["banana"]) }]);
        expect(searchEngine.getAllTerms().toSorted()).toEqual(["banana", "cherry"]);
      });
    });

    describe("getTermsStartingWith", () => {
      test("finds the terms with a prefix, alphabetically", () => {
        const searchEngine = createEngine([createDoc("a", "apricot"), createDoc("b", "apple", "banana")]);

        expect(searchEngine.getTermsStartingWith("ap")).toEqual(["apple", "apricot"]);
      });

      test("follows added and corrected docs", () => {
        const doc = createDoc("a", "apple");
        const searchEngine = createEngine([doc]);

        searchEngine.add([createDoc("b", "apricot")]);
        searchEngine.update([{ doc, oldTerms: new Set(["apple"]), newTerms: new Set(["banana"]) }]);
        expect(searchEngine.getTermsStartingWith("ap")).toEqual(["apricot"]);
      });
    });
  });
}

const implementations:{ name: string; implementation: Searcher; supportsAST: boolean }[] = [
  {
    name: "SetSearchEngine",
    implementation: (query, docs) => searchWithEngine(
      new SetSearchEngine<Doc>({ getTerms, getMetric, stringInterner: new StringInterner() }, docs),
      query,
      docs
    ),
    supportsAST: true
  },
  {
    name: "BitSearchEngine",
    implementation: (query, docs) => searchWithEngine(
      new BitSearchEngine<Doc>({ getTerms, getMetric, stringInterner: new StringInterner() }, docs),
      query,
      docs
    ),
    supportsAST: true
  },
  {
    name: "SearchQuery",
    implementation: (query, docs) => parseSearchQuery<Doc>(query).filter(docs).map(getName),
    supportsAST: false
  }
];

for (const { name, implementation, supportsAST } of implementations) {
  describe(name, () => {
    const assertMatches: Parameters<NonNullable<SearchCaseGroup["run"]>>[0] = (query, expectedFruitNames): void => {
      expect(implementation(query, FRUIT_CORPUS.fruits).sort(), query).toEqual([...expectedFruitNames].sort());
    };

    for (const searchCaseGroup of SEARCH_CASES) {
      if (searchCaseGroup.isAST && !supportsAST) {
        continue;
      }

      test(searchCaseGroup.name, () => {
        searchCaseGroup.cases?.forEach(({ query, expectedFruitNames }) => assertMatches(query, expectedFruitNames));
        searchCaseGroup.run?.(assertMatches);
      });
    }
  });
}
