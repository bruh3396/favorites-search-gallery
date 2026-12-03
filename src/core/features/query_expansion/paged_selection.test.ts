import { DEFAULT_PAGED_SELECTION_CONFIGURATION, PagedSelection } from "@/core/features/query_expansion/paged_selection";
import { describe, expect, test } from "vitest";
import { Signal } from "@/core/utils/reactive/signal";

interface Setup {
  items: Signal<readonly string[]>;
  pagedSelection: PagedSelection<string>;
}

function setup(initialItems: readonly string[] = ["a", "b", "c", "d", "e"], pageSize = 2): Setup {
  const items = new Signal(initialItems);
  const pagedSelection = new PagedSelection({ ...DEFAULT_PAGED_SELECTION_CONFIGURATION, pageSize }, { items });
  return { items, pagedSelection };
}

describe("PagedSelection", () => {
  test("shows the first page", () => {
    const { pagedSelection } = setup();

    expect(pagedSelection.shownItems.value).toEqual(["a", "b"]);
    expect(pagedSelection.nextPageCount.value).toBe(2);
  });

  test("shows the first page again when the items change", () => {
    const { items, pagedSelection } = setup();

    pagedSelection.showMore();
    items.value = ["x", "y", "z"];
    expect(pagedSelection.shownItems.value).toEqual(["x", "y"]);
  });

  test("selects the first shown item by default", () => {
    const { pagedSelection } = setup();

    expect(pagedSelection.selectedItem.value).toBe("a");
  });

  test("selects nothing when there are no items", () => {
    const { pagedSelection } = setup([]);

    expect(pagedSelection.selectedItem.value).toBeUndefined();
    expect(pagedSelection.nextPageCount.value).toBe(0);
  });

  describe("showMore", () => {
    test("shows another page, then what is left", () => {
      const { pagedSelection } = setup();

      pagedSelection.showMore();
      expect(pagedSelection.shownItems.value).toEqual(["a", "b", "c", "d"]);
      expect(pagedSelection.nextPageCount.value).toBe(1);
      pagedSelection.showMore();
      expect(pagedSelection.shownItems.value).toEqual(["a", "b", "c", "d", "e"]);
      expect(pagedSelection.nextPageCount.value).toBe(0);
    });
  });

  describe("select", () => {
    test("selects the given item", () => {
      const { pagedSelection } = setup();

      pagedSelection.select("b");
      expect(pagedSelection.selectedItem.value).toBe("b");
    });

    test("falls back to the first shown item once the selected one is gone", () => {
      const { items, pagedSelection } = setup();

      pagedSelection.select("b");
      items.value = ["x", "y"];
      expect(pagedSelection.selectedItem.value).toBe("x");
    });
  });

  describe("selectRelative", () => {
    test("moves the selection and stops at the ends of the shown items", () => {
      const { pagedSelection } = setup();

      pagedSelection.selectRelative(1);
      expect(pagedSelection.selectedItem.value).toBe("b");
      pagedSelection.selectRelative(1);
      expect(pagedSelection.selectedItem.value).toBe("b");
      pagedSelection.selectRelative(-5);
      expect(pagedSelection.selectedItem.value).toBe("a");
    });

    test("selects nothing when there are no items", () => {
      const { pagedSelection } = setup([]);

      pagedSelection.selectRelative(1);
      expect(pagedSelection.selectedItem.value).toBeUndefined();
    });
  });
});
