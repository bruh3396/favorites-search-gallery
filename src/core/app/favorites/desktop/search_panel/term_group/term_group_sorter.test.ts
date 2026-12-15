import { describe, expect, test } from "vitest";
import { TermGroup } from "@/core/domain/search/engines/term_group";
import { sortTermGroups } from "@/core/app/favorites/desktop/search_panel/term_group/term_group_sorter";

const TERM_GROUPS: readonly TermGroup<string>[] = [
  { term: "banana", count: 2, representativeDoc: "b" },
  { term: "apple", count: 2, representativeDoc: "a" },
  { term: "cherry", count: 5, representativeDoc: "c" }
];

function readTerms(termGroups: readonly TermGroup<string>[]): string[] {
  return termGroups.map(({ term }) => term);
}

describe("sortTermGroups", () => {
  test("sorts by count, breaking ties by name", () => {
    expect([
      readTerms(sortTermGroups(TERM_GROUPS, { groupSortKey: "count", isGroupSortAscending: false })),
      readTerms(sortTermGroups(TERM_GROUPS, { groupSortKey: "count", isGroupSortAscending: true }))
    ]).toEqual([["cherry", "apple", "banana"], ["apple", "banana", "cherry"]]);
  });

  test("sorts by name in either direction", () => {
    expect([
      readTerms(sortTermGroups(TERM_GROUPS, { groupSortKey: "name", isGroupSortAscending: true })),
      readTerms(sortTermGroups(TERM_GROUPS, { groupSortKey: "name", isGroupSortAscending: false }))
    ]).toEqual([["apple", "banana", "cherry"], ["cherry", "banana", "apple"]]);
  });
});
