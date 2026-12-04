import { Signal, computed } from "@/core/utils/reactive/signal";
import { describe, expect, test } from "vitest";
import { MultipleSelection } from "@/core/features/snippets/multiple_selection";

interface Doc {
  readonly name: string;
}

interface SelectAllState {
  readonly allSelected: boolean;
  readonly partlySelected: boolean;
}

function setup(names: readonly string[]): { multipleSelection: MultipleSelection<Doc>; docs: Signal<readonly Doc[]> } {
  const docs = new Signal<readonly Doc[]>(names.map(name => ({ name })));
  const multipleSelection = new MultipleSelection<Doc>({ items: docs, getKey: (doc): string => doc.name });
  return { multipleSelection, docs };
}

function getSelectedNames(multipleSelection: MultipleSelection<Doc>): string[] {
  return multipleSelection.selectedItems.value.map(doc => doc.name);
}

function readSelectAllState(multipleSelection: MultipleSelection<Doc>): SelectAllState {
  return { allSelected: multipleSelection.allSelected.value, partlySelected: multipleSelection.partlySelected.value };
}

const NONE_SELECTED: SelectAllState = { allSelected: false, partlySelected: false };
const PARTLY_SELECTED: SelectAllState = { allSelected: false, partlySelected: true };
const ALL_SELECTED: SelectAllState = { allSelected: true, partlySelected: false };

describe("MultipleSelection", () => {
  test("starts with nothing selected", () => {
    const { multipleSelection } = setup(["apples", "pets"]);

    expect([getSelectedNames(multipleSelection), readSelectAllState(multipleSelection)]).toEqual([[], NONE_SELECTED]);
  });

  test("selects nothing when there are no items to select", () => {
    const { multipleSelection } = setup([]);

    multipleSelection.setAllSelected(true);
    expect(readSelectAllState(multipleSelection)).toEqual(NONE_SELECTED);
  });

  test("lists selected items in item order, not toggle order", () => {
    const { multipleSelection, docs } = setup(["apples", "fruits", "pets"]);

    multipleSelection.toggle(docs.value[2]);
    multipleSelection.toggle(docs.value[0]);
    expect(getSelectedNames(multipleSelection)).toEqual(["apples", "pets"]);
  });

  test("keeps an item selected when a copy with the same key replaces it", () => {
    const { multipleSelection, docs } = setup(["apples"]);

    multipleSelection.toggle(docs.value[0]);
    docs.value = [{ name: "apples" }];
    expect(getSelectedNames(multipleSelection)).toEqual(["apples"]);
  });

  test("counts only current items, and restores hidden selections when they return", () => {
    const { multipleSelection, docs } = setup(["apples", "pets"]);
    const currentDocs = docs.value;

    multipleSelection.setAllSelected(true);
    docs.value = [currentDocs[0]];
    const narrowedState = [getSelectedNames(multipleSelection), readSelectAllState(multipleSelection)];

    docs.value = currentDocs;
    expect([narrowedState, getSelectedNames(multipleSelection)]).toEqual([[["apples"], ALL_SELECTED], ["apples", "pets"]]);
  });

  describe("isSelected", () => {
    test("updates a computed that reads it", () => {
      const { multipleSelection, docs } = setup(["apples"]);
      const selected = computed(() => multipleSelection.isSelected(docs.value[0]));
      const initialSelected = selected.value;

      multipleSelection.toggle(docs.value[0]);
      expect([initialSelected, selected.value]).toEqual([false, true]);
    });
  });

  describe("toggle", () => {
    test("selects an unselected item, partly selecting the items", () => {
      const { multipleSelection, docs } = setup(["apples", "pets"]);

      multipleSelection.toggle(docs.value[0]);
      expect([getSelectedNames(multipleSelection), readSelectAllState(multipleSelection)]).toEqual([["apples"], PARTLY_SELECTED]);
    });

    test("unselects a selected item", () => {
      const { multipleSelection, docs } = setup(["apples", "pets"]);

      multipleSelection.toggle(docs.value[0]);
      multipleSelection.toggle(docs.value[0]);
      expect([getSelectedNames(multipleSelection), readSelectAllState(multipleSelection)]).toEqual([[], NONE_SELECTED]);
    });

    test("selects all once every item is toggled on", () => {
      const { multipleSelection, docs } = setup(["apples", "pets"]);

      multipleSelection.toggle(docs.value[0]);
      multipleSelection.toggle(docs.value[1]);
      expect(readSelectAllState(multipleSelection)).toEqual(ALL_SELECTED);
    });
  });

  describe("setAllSelected", () => {
    test("selects every current item", () => {
      const { multipleSelection, docs } = setup(["apples", "fruits", "pets"]);

      multipleSelection.toggle(docs.value[1]);
      multipleSelection.setAllSelected(true);
      expect([getSelectedNames(multipleSelection), readSelectAllState(multipleSelection)]).toEqual([["apples", "fruits", "pets"], ALL_SELECTED]);
    });

    test("unselects only current items, keeping hidden selections", () => {
      const { multipleSelection, docs } = setup(["apples", "pets"]);
      const currentDocs = docs.value;

      multipleSelection.setAllSelected(true);
      docs.value = [currentDocs[0]];
      multipleSelection.setAllSelected(false);
      docs.value = currentDocs;
      expect(getSelectedNames(multipleSelection)).toEqual(["pets"]);
    });
  });

  describe("clear", () => {
    test("unselects everything, hidden selections included", () => {
      const { multipleSelection, docs } = setup(["apples", "pets"]);
      const currentDocs = docs.value;

      multipleSelection.setAllSelected(true);
      docs.value = [currentDocs[0]];
      multipleSelection.clear();
      docs.value = currentDocs;
      expect(getSelectedNames(multipleSelection)).toEqual([]);
    });
  });
});
