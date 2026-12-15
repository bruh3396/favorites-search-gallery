import { MobileSuggestionList, MobileSuggestionListClass } from "@/core/app/favorites/mobile/screen/search_editor/mobile_suggestion_list";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import MOBILE_SUGGESTION_LIST_CSS from "@/core/app/favorites/mobile/screen/search_editor/mobile_suggestion_list.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { Suggestion } from "@/core/ui/components/shared/suggestion_list/suggestion";
import { expectClassesStyled } from "@/testing/css_utilities";

const SUGGESTIONS: readonly Suggestion[] = [
  { text: "cat_ears", icon: "search", detail: "812", matchedLength: 3 },
  { text: "cats", detail: "41" },
  { text: "score:" }
];

interface Setup {
  list: HTMLElement;
  suggestions: Signal<readonly Suggestion[]>;
  highlightedIndex: Signal<number | null>;
  onAccept: Mock<(suggestion: Suggestion) => void>;
}

function setup(initialSuggestions: readonly Suggestion[] = SUGGESTIONS): Setup {
  const suggestions = new Signal(initialSuggestions);
  const highlightedIndex = new Signal<number | null>(null);
  const onAccept = vi.fn<(suggestion: Suggestion) => void>();
  const { result: list, dispose } = render(document, () => (
    <MobileSuggestionList suggestions={suggestions} highlightedIndex={highlightedIndex} onAccept={onAccept} />
  ));

  onTestFinished(dispose);
  return { list, suggestions, highlightedIndex, onAccept };
}

function queryOptions(list: HTMLElement): HTMLElement[] {
  return [...list.querySelectorAll<HTMLElement>("[role=option]")];
}

describe("MobileSuggestionList", () => {
  test("shows a row for each suggestion in a listbox", () => {
    const { list } = setup();

    expect([list.getAttribute("role"), queryOptions(list).map(option => option.textContent)]).toEqual(["listbox", ["cat_ears812", "cats41", "score:"]]);
  });

  test("bolds the matched start of a suggestion", () => {
    const { list } = setup();

    expect(queryOptions(list)[0].querySelector("b")!.textContent).toBe("cat");
  });

  test("shows an icon only on a row that has one", () => {
    const { list } = setup();

    expect(queryOptions(list).map(option => option.querySelector("svg") !== null)).toEqual([true, false, false]);
  });

  test("applies the text class name it was given", () => {
    const { list } = setup([{ text: "alice", textClassName: "fsg-Test-text" }]);

    expect(list.querySelector(".fsg-Test-text")!.textContent).toBe("alice");
  });

  test("follows the suggestions as they change", () => {
    const { list, suggestions } = setup();

    suggestions.value = [{ text: "dog" }];
    expect(queryOptions(list).map(option => option.textContent)).toEqual(["dog"]);
  });

  test("selects only the highlighted row", () => {
    const { list, highlightedIndex } = setup();

    highlightedIndex.value = 1;
    expect(queryOptions(list).map(option => option.getAttribute("aria-selected"))).toEqual(["false", "true", "false"]);
  });

  test("accepts the tapped suggestion", () => {
    const { list, onAccept } = setup();

    queryOptions(list)[1].click();
    expect(onAccept).toHaveBeenCalledExactlyOnceWith(SUGGESTIONS[1]);
  });

  test("keeps focus where it is when pressed", () => {
    const { list } = setup();
    const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });

    queryOptions(list)[0].dispatchEvent(press);
    expect(press.defaultPrevented).toBe(true);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(MobileSuggestionListClass, MOBILE_SUGGESTION_LIST_CSS);
  });
});
