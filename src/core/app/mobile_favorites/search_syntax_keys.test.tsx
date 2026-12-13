import { SearchSyntaxKeys, SearchSyntaxKeysClass } from "@/core/app/mobile_favorites/search_syntax_keys";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import SEARCH_SYNTAX_KEYS_CSS from "@/core/app/mobile_favorites/search_syntax_keys.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

describe("SearchSyntaxKeys", () => {
  test("offers each key under the name of its syntax section", () => {
    const { result: keys } = render(document, () => <SearchSyntaxKeys insert={vi.fn()} />);

    const labeledKeys = [...keys.querySelectorAll("button")].map(button => [button.textContent, button.getAttribute("aria-label")]);

    expect(labeledKeys).toEqual([["(", "Group"], [")", "End Group"], ["~", "Or"], ["-", "Negate"], ["*", "Wildcard"], [":", "Metadata"]]);
  });

  test("inserts the tapped key", () => {
    const insert = vi.fn();
    const { result: keys } = render(document, () => <SearchSyntaxKeys insert={insert} />);

    keys.querySelector<HTMLButtonElement>("[aria-label='Negate']")!.click();
    expect(insert.mock.calls).toEqual([["-"]]);
  });

  test("never takes focus from the box on a tap", () => {
    const { result: keys } = render(document, () => <SearchSyntaxKeys insert={vi.fn()} />);
    const pointerdown = new Event("pointerdown", { bubbles: true, cancelable: true });

    keys.querySelector("button")!.dispatchEvent(pointerdown);
    expect(pointerdown.defaultPrevented).toBe(true);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SearchSyntaxKeysClass, SEARCH_SYNTAX_KEYS_CSS);
  });
});
