import { Segmented, SegmentedClass } from "@/core/ui/components/desktop/segmented/segmented";
import { afterEach, describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import SEGMENTED_CSS from "@/core/ui/components/desktop/segmented/segmented.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { expectClassesStyled } from "@/testing/css_utilities";

type Layout = "column" | "row" | "square" | "none";

const CHOICES = [
  { value: "column", label: "Column" },
  { value: "row", label: "Row" },
  { value: "square", label: "Square" }
] as const;

interface Setup {
  element: HTMLElement;
  dispose: () => void;
  value: Signal<Layout>;
  disabled: Signal<boolean>;
  onValueChange: (layout: Layout) => void;
  radios: HTMLButtonElement[];
}

function setup(layout: Layout = "none"): Setup {
  const value = new Signal<Layout>(layout);
  const disabled = new Signal(false);
  const onValueChange = vi.fn();
  const { result: element, dispose } = render(document, () => (
    <Segmented<Layout> controlChoices={CHOICES} value={value} disabled={disabled} onValueChange={onValueChange} />
  ));

  document.body.append(element);
  return { element, dispose, value, disabled, onValueChange, radios: [...element.querySelectorAll<HTMLButtonElement>("[role=radio]")] };
}

function setupIcons(): HTMLButtonElement[] {
  const choices = [{ value: "row", label: "Row", icon: "layoutRow" }, { value: "column", label: "Column" }] as const;
  const { result } = render(document, () => (
    <Segmented<Layout> controlChoices={choices} value={new Signal<Layout>("row")} onValueChange={() => undefined} />
  ));
  return [...result.querySelectorAll<HTMLButtonElement>("[role=radio]")];
}

function press(target: HTMLElement, key: string): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

  target.dispatchEvent(event);
  return event;
}

function readCheckedStates(radios: HTMLButtonElement[]): boolean[] {
  return radios.map(radio => radio.getAttribute("aria-checked") === "true");
}

function readTabIndexes(radios: HTMLButtonElement[]): number[] {
  return radios.map(radio => radio.tabIndex);
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("Segmented", () => {
  test("renders a radio group with one radio button per option", () => {
    const { element, radios } = setup();

    expect(element.getAttribute("role")).toBe("radiogroup");
    expect(radios.map(radio => radio.textContent)).toEqual(["Column", "Row", "Square"]);
    expect(radios.every(radio => radio.type === "button")).toBe(true);
  });

  test("checks nothing and makes the first option the tab stop while its value is not an option", () => {
    const { radios } = setup();

    expect(readCheckedStates(radios)).toEqual([false, false, false]);
    expect(readTabIndexes(radios)).toEqual([0, -1, -1]);
  });

  test("defaults to medium unless given a size", () => {
    const { result } = render(document, () => <Segmented<string> controlChoices={CHOICES} value={new Signal("row")} onValueChange={vi.fn()} size="small" />);

    expect(setup().element.dataset.size).toBe("medium");
    expect(result.dataset.size).toBe("small");
  });

  test("follows its value and makes only the checked option a tab stop", () => {
    const { radios, value } = setup();

    value.value = "row";
    expect(readCheckedStates(radios)).toEqual([false, true, false]);
    expect(readTabIndexes(radios)).toEqual([-1, 0, -1]);
  });

  test("reports a clicked option without changing itself", () => {
    const { radios, onValueChange } = setup("column");

    radios[2].click();
    expect(onValueChange).toHaveBeenLastCalledWith("square");
    expect(readCheckedStates(radios)).toEqual([true, false, false]);
  });

  test("does not report the option that is already checked", () => {
    const { radios, onValueChange } = setup("row");

    radios[1].click();
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test.each([
    ["ArrowRight", "row", 2],
    ["ArrowDown", "row", 2],
    ["ArrowLeft", "row", 0],
    ["ArrowUp", "row", 0],
    ["ArrowRight", "square", 0],
    ["ArrowLeft", "column", 2],
    ["Home", "square", 0],
    ["End", "column", 2]
  ] as const)("moves on %s from %s to option %i, focusing and reporting it", (key, from, to) => {
    const { radios, onValueChange } = setup(from);
    const index = CHOICES.findIndex(choice => choice.value === from);

    radios[index].focus();
    expect(press(radios[index], key).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(radios[to]);
    expect(onValueChange).toHaveBeenLastCalledWith(CHOICES[to].value);
  });

  test("ignores other keys", () => {
    const { radios, onValueChange } = setup();

    expect(press(radios[0], "Enter").defaultPrevented).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test("disables every option and ignores clicks while disabled", () => {
    const { radios, disabled, onValueChange } = setup();

    disabled.value = true;
    radios[1].click();
    expect(radios.every(radio => radio.disabled)).toBe(true);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  test("stops following its value once disposed", () => {
    const { radios, value, dispose } = setup("column");

    dispose();
    value.value = "row";
    expect(readCheckedStates(radios)).toEqual([true, false, false]);
  });

  test("draws an icon in place of a choice's label and names the option by it", () => {
    const [row, column] = setupIcons();

    expect([row.querySelector("svg") !== null, row.textContent, row.getAttribute("aria-label"), row.title]).toEqual([true, "", "Row", "Row"]);
    expect([column.textContent, column.hasAttribute("aria-label")]).toEqual(["Column", false]);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SegmentedClass, SEGMENTED_CSS);
  });
});
