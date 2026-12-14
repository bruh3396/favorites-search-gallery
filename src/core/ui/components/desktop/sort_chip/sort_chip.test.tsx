import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { OptionMenuClass } from "@/core/ui/components/desktop/option_menu/option_menu";
import { Signal } from "@/core/utils/reactive/signal";
import { SortChip } from "@/core/ui/components/desktop/sort_chip/sort_chip";

type Fruit = "apple" | "pear" | "any";

interface Setup {
  chip: HTMLElement;
  onSortKeyChange: Mock<(fruit: Fruit) => void>;
  onSortAscendingChange: Mock<(isSortAscending: boolean) => void>;
}

function setup(sortKey: Fruit | undefined, { isSortAscending = false }: { isSortAscending?: boolean } = {}): Setup {
  const onSortKeyChange = vi.fn<(fruit: Fruit) => void>();
  const onSortAscendingChange = vi.fn<(isSortAscending: boolean) => void>();
  const { result: chip, dispose } = render(document, () => (
    <SortChip<Fruit>
      controlChoices={[{ value: "apple", label: "Apple" }, { value: "pear", label: "Pear" }, { value: "any", label: "Any" }]}
      sortKey={new Signal(sortKey)}
      isSortAscending={new Signal(isSortAscending)}
      highlighted={new Signal(false)}
      directionlessSortKeys={["any"]}
      unsortedLabel="Mixed"
      onSortKeyChange={onSortKeyChange}
      onSortAscendingChange={onSortAscendingChange}
    />
  ));
  const container = document.createElement("div");

  container.append(chip);
  document.body.append(container);
  onTestFinished(() => {
    dispose();
    container.remove();
  });
  return { chip, onSortKeyChange, onSortAscendingChange };
}

function queryOptions(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>(`.${OptionMenuClass.option}`)];
}

function queryOption(label: string): HTMLElement {
  return queryOptions().find(option => option.textContent === label)!;
}

describe("SortChip", () => {
  test.each([
    { sortKey: "apple", isSortAscending: false, expected: "SortApple ↓" },
    { sortKey: "pear", isSortAscending: true, expected: "SortPear ↑" },
    { sortKey: "any", isSortAscending: true, expected: "SortAny" },
    { sortKey: undefined, isSortAscending: false, expected: "SortMixed" }
  ] as const)("shows $expected", ({ sortKey, isSortAscending, expected }) => {
    expect(setup(sortKey, { isSortAscending }).chip.textContent).toBe(expected);
  });

  test("offers every sort, then Ascending", () => {
    setup("apple").chip.click();
    expect(queryOptions().map(option => option.textContent)).toEqual(["Apple", "Pear", "Any", "Ascending"]);
  });

  test("marks no sort while unsorted", () => {
    setup(undefined).chip.click();
    expect(queryOptions().map(option => option.getAttribute("aria-selected"))).toEqual(["false", "false", "false", "false"]);
  });

  test("reports a picked sort and closes", () => {
    const { chip, onSortKeyChange } = setup("apple");

    chip.click();
    queryOption("Pear").click();
    expect(onSortKeyChange).toHaveBeenCalledExactlyOnceWith("pear");
    expect(queryOptions()).toEqual([]);
  });

  test("reports the flipped direction and stays open", () => {
    const { chip, onSortAscendingChange } = setup("apple", { isSortAscending: true });

    chip.click();
    queryOption("Ascending").click();
    expect(onSortAscendingChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(queryOptions()).not.toEqual([]);
  });

  test("disables Ascending for a sort without direction", () => {
    const { chip, onSortAscendingChange } = setup("any");

    chip.click();
    queryOption("Ascending").click();
    expect(queryOption("Ascending").getAttribute("aria-disabled")).toBe("true");
    expect(onSortAscendingChange).not.toHaveBeenCalled();
  });
});
