import { describe, expect, test } from "vitest";
import { BitIndex } from "@/core/domain/search/engines/bit/indexes/bit_index";
import { BitTermGrouper } from "@/core/domain/search/engines/bit/logic/bit_term_grouper";
import { StringInterner } from "@/core/utils/string/string_interner";
import { Tagged } from "@/core/domain/tag/tagged";

interface Item extends Tagged { id: string }

function createItem(id: string, ...tags: string[]): Item {
  return { id, tags: new Set(tags) };
}

function group(indexedItems: Item[], terms: string[], items: readonly Item[]): [string, number, string][] {
  const bitIndex = new BitIndex<Item>({ getTerms: (item): Iterable<string> => item.tags, stringInterner: new StringInterner() });

  bitIndex.build(indexedItems);
  return new BitTermGrouper(bitIndex).groupDocsByTerm(terms, items).map(termGroup => [termGroup.term, termGroup.count, termGroup.representativeDoc.id]);
}

describe("BitTermGrouper", () => {
  describe("groupDocsByTerm", () => {
    test("groups every indexed doc by the given terms", () => {
      const items = [createItem("1", "red", "sweet"), createItem("2", "red"), createItem("3", "sweet")];

      expect(group(items, ["red", "sweet"], items)).toEqual([["red", 2, "2"], ["sweet", 2, "3"]]);
    });

    test("groups only the given docs", () => {
      const items = [createItem("1", "red"), createItem("2", "red", "sweet"), createItem("3", "sweet")];

      expect(group(items, ["red", "sweet"], [items[0], items[2]])).toEqual([["red", 1, "1"], ["sweet", 1, "3"]]);
    });

    test("prefers a doc carrying no other grouped term", () => {
      const items = [createItem("together", "red", "sweet"), createItem("red alone", "red"), createItem("sweet alone", "sweet")];

      expect(group(items, ["red", "sweet"], items)).toEqual([["red", 2, "red alone"], ["sweet", 2, "sweet alone"]]);
    });

    test("avoids repeating a representative while another doc is left", () => {
      const items = [createItem("first", "red", "sweet"), createItem("second", "red", "sweet")];

      expect(group(items, ["red", "sweet"], items)).toEqual([["red", 2, "first"], ["sweet", 2, "second"]]);
    });

    test("repeats a representative when no other doc is left", () => {
      const items = [createItem("together", "red", "sweet")];

      expect(group(items, ["red", "sweet"], items)).toEqual([["red", 1, "together"], ["sweet", 1, "together"]]);
    });

    test("lets the term with the fewest docs pick first", () => {
      const items = [createItem("trio", "red", "sour", "sweet"), createItem("pair", "red", "sweet")];

      expect(group(items, ["red", "sour", "sweet"], items)).toEqual([["red", 2, "pair"], ["sour", 1, "trio"], ["sweet", 2, "trio"]]);
    });

    test("skips a term no doc carries", () => {
      const items = [createItem("1", "red")];

      expect(group(items, ["red", "ghost"], items)).toEqual([["red", 1, "1"]]);
    });

    test("ignores a given doc that was never indexed", () => {
      const items = [createItem("1", "red"), createItem("2", "sweet"), createItem("3", "sour")];

      expect(group(items, ["red"], [items[0], createItem("stray", "red")])).toEqual([["red", 1, "1"]]);
    });
  });
});
