import { describe, expect, test } from "vitest";
import { BitSearchEngine } from "@/core/domain/search/engines/bit/bit_search_engine";
import { SearchEngine } from "@/core/domain/search/engines/search_engine";
import { SetSearchEngine } from "@/core/domain/search/engines/set/set_search_engine";
import { StringInterner } from "@/core/utils/string/string_interner";
import { Tagged } from "@/core/domain/tag/tagged";
import { parseSearchExpression } from "@/core/domain/search/syntax/parsers/search_expression_parser";
import { parseSearchQuery } from "@/core/domain/search/syntax/parsers/search_query_parser";

type Doc = Tagged & { name: string };

function createDoc(name: string, ...tags: string[]): Doc {
  return { name, tags: new Set(tags.sort()) };
}

const getTerms = (doc: Doc): Iterable<string> => doc.tags;
const getMetric = (): number => 0;
const docs: Doc[] = [
  createDoc("one", "red", "#alpha"),
  createDoc("two", "red", "blue", "#alpha", "#beta"),
  createDoc("three", "blue")
];
const cases: [query: string, expectedNames: string[]][] = [
  ["#alpha", ["one", "two"]],
  ["-#alpha", ["three"]],
  ["#alpha -#beta", ["one"]],
  ["red -#beta", ["one"]],
  ["( #beta ~ blue )", ["two", "three"]],
  ["#a*", ["one", "two"]],
  ["#*", ["one", "two"]],
  ["-#*", ["three"]],
  ["*eta", ["two"]],
  ["alpha", []],
  ["#", []]
];

function searchWithEngine(searchEngine: SearchEngine<Doc>, query: string): string[] {
  return searchEngine.search(parseSearchExpression(query), docs).map(doc => doc.name);
}

const engineDependencies = { getTerms, getMetric, stringInterner: new StringInterner() };
const implementations: { name: string; search: (query: string) => string[] }[] = [
  { name: "SetSearchEngine", search: query => searchWithEngine(new SetSearchEngine<Doc>(engineDependencies, docs), query) },
  { name: "BitSearchEngine", search: query => searchWithEngine(new BitSearchEngine<Doc>(engineDependencies, docs), query) },
  { name: "SearchQuery", search: query => parseSearchQuery<Doc>(query).filter(docs).map(doc => doc.name) }
];

for (const { name, search } of implementations) {
  describe(name, () => {
    test("searches # terms like any other term", () => {
      for (const [query, expectedNames] of cases) {
        expect(search(query).sort(), query).toEqual([...expectedNames].sort());
      }
    });
  });
}
