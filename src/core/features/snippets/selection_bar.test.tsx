import { SelectionBar, SelectionBarClass, SelectionBarProps } from "@/core/features/snippets/selection_bar";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import SELECTION_BAR_CSS from "@/core/features/snippets/selection_bar.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

function setup(partialSelectionBarProps: Partial<SelectionBarProps> = {}): HTMLElement {
  return render(document, () => (
    <SelectionBar
      selectedCount={new Signal(0)}
      allSelected={new Signal(false)}
      partlySelected={new Signal(false)}
      onAllSelectedChange={vi.fn()}
      cancel={vi.fn()}
      {...partialSelectionBarProps}
    />
  )).result;
}

function readSelectAll(selectionBar: HTMLElement): HTMLButtonElement {
  return selectionBar.querySelector<HTMLButtonElement>("[role=checkbox][aria-label=\"Select All\"]")!;
}

describe("SelectionBar", () => {
  test("follows the selected count", () => {
    const selectedCount = new Signal(2);
    const selectionBar = setup({ selectedCount });
    const initialText = selectionBar.querySelector(`.${SelectionBarClass.count}`)!.textContent;

    selectedCount.value = 3;
    expect([initialText, selectionBar.querySelector(`.${SelectionBarClass.count}`)!.textContent]).toEqual(["2 selected", "3 selected"]);
  });

  test("shows Select All as mixed while partly selected", () => {
    expect(readSelectAll(setup({ partlySelected: new Signal(true) })).getAttribute("aria-checked")).toBe("mixed");
  });

  test("asks to select all when not all are selected", () => {
    const onAllSelectedChange = vi.fn();

    readSelectAll(setup({ onAllSelectedChange })).click();
    expect(onAllSelectedChange).toHaveBeenCalledWith(true);
  });

  test("asks to unselect all when all are selected", () => {
    const onAllSelectedChange = vi.fn();

    readSelectAll(setup({ allSelected: new Signal(true), onAllSelectedChange })).click();
    expect(onAllSelectedChange).toHaveBeenCalledWith(false);
  });

  test("shows its actions and asks to cancel", () => {
    const cancel = vi.fn();
    const { result: selectionBar } = render(document, () => (
      <SelectionBar
        selectedCount={new Signal(0)}
        allSelected={new Signal(false)}
        partlySelected={new Signal(false)}
        onAllSelectedChange={vi.fn()}
        cancel={cancel}
        actionsChild={<button type="button">Delete</button>}
      />
    ));

    [...selectionBar.querySelectorAll("button")].find(button => button.textContent === "Cancel")!.click();
    expect([[...selectionBar.querySelectorAll("button")].some(button => button.textContent === "Delete"), cancel.mock.calls.length]).toEqual([true, 1]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SelectionBarClass, SELECTION_BAR_CSS);
  });
});
