import { describe, expect, test } from "vitest";
import { groupByTerm } from "@/core/domain/search/term_grouper";

interface Doc {
  readonly name: string;
  readonly terms: readonly string[];
}

function createDoc(name: string, ...terms: string[]): Doc {
  return { name, terms };
}

function group(docs: readonly Doc[], terms: readonly string[], indexedDocs: readonly Doc[] = docs): [string, number, string][] {
  const getDocsWithTerm = (term: string): readonly Doc[] => indexedDocs.filter(doc => doc.terms.includes(term));
  return groupByTerm(docs, terms, getDocsWithTerm).map(({ term, count, representativeDoc }) => [term, count, representativeDoc.name]);
}

describe("groupByTerm", () => {
  test("prefers a doc carrying no other grouped term over an earlier one that does", () => {
    const docs = [createDoc("together", "apple", "banana"), createDoc("apple alone", "apple"), createDoc("banana alone", "banana")];

    expect(group(docs, ["apple", "banana"])).toEqual([["apple", 2, "apple alone"], ["banana", 2, "banana alone"]]);
  });

  test("avoids repeating a representative while another doc is left", () => {
    const docs = [createDoc("first", "apple", "banana"), createDoc("second", "apple", "banana")];

    expect(group(docs, ["apple", "banana"])).toEqual([["apple", 2, "first"], ["banana", 2, "second"]]);
  });

  test("repeats a representative when no other doc is left", () => {
    const docs = [createDoc("together", "apple", "banana")];

    expect(group(docs, ["apple", "banana"])).toEqual([["apple", 1, "together"], ["banana", 1, "together"]]);
  });

  test("lets the term with the fewest docs pick first", () => {
    const docs = [createDoc("trio", "apple", "banana", "cherry"), createDoc("pair", "apple", "cherry")];

    expect(group(docs, ["apple", "banana", "cherry"])).toEqual([["banana", 1, "trio"], ["apple", 2, "pair"], ["cherry", 2, "trio"]]);
  });

  test("picks representatives in the given order of docs, not the index's", () => {
    const indexedDocs = [createDoc("older", "apple"), createDoc("newer", "apple")];

    expect(group(indexedDocs, ["apple"])).toEqual([["apple", 2, "older"]]);
    expect(group(indexedDocs.toReversed(), ["apple"], indexedDocs)).toEqual([["apple", 2, "newer"]]);
  });

  test("counts every doc carrying the term, shared or not", () => {
    const docs = [createDoc("a", "apple"), createDoc("b", "apple"), createDoc("c", "apple"), createDoc("d", "apple", "banana")];

    expect(group(docs, ["apple", "banana"]).map(([term, count]) => [term, count])).toEqual([["banana", 1], ["apple", 4]]);
  });

  test("ignores indexed docs outside the given ones and skips terms left with none", () => {
    const givenDoc = createDoc("given", "apple");
    const indexedDocs = [givenDoc, createDoc("elsewhere", "apple", "banana")];

    expect(group([givenDoc], ["apple", "banana"], indexedDocs)).toEqual([["apple", 1, "given"]]);
  });

  test("ignores terms that are not grouped when telling whether a doc carries another", () => {
    const docs = [createDoc("with an ungrouped term", "apple", "leaf"), createDoc("plain", "apple")];

    expect(group(docs, ["apple"])).toEqual([["apple", 2, "with an ungrouped term"]]);
  });

  test("breaks a tie in doc count by term name", () => {
    const docs = [createDoc("a", "cherry"), createDoc("b", "apple")];

    expect(group(docs, ["cherry", "apple"]).map(([term]) => term)).toEqual(["apple", "cherry"]);
  });

  test("returns nothing for no docs", () => {
    expect(group([], ["apple"], [createDoc("elsewhere", "apple")])).toEqual([]);
  });
});
