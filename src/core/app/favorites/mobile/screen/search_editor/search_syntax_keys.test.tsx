import { SearchSyntaxKeys, SearchSyntaxKeysClass } from "@/core/app/favorites/mobile/screen/search_editor/search_syntax_keys";
import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import SEARCH_SYNTAX_KEYS_CSS from "@/core/app/favorites/mobile/screen/search_editor/search_syntax_keys.css?inline";
import { expectClassesStyled } from "@/testing/css_utilities";

function renderKeys({ insert = vi.fn(), openSearchSyntax = vi.fn() } = {}): HTMLElement {
  return render(document, () => <SearchSyntaxKeys insert={insert} openSearchSyntax={openSearchSyntax} />).result;
}

describe("SearchSyntaxKeys", () => {
  test("offers each key under the name of its syntax section, then the guide", () => {
    const labeledKeys = [...renderKeys().querySelectorAll("button")].map(button => [button.textContent, button.getAttribute("aria-label")]);

    expect(labeledKeys)
      .toEqual([["(", "Group"], [")", "End Group"], ["~", "Or"], ["-", "Negate"], ["*", "Wildcard"], [":", "Metadata"], ["?", "Search Syntax"]]);
  });

  test("inserts the tapped key", () => {
    const insert = vi.fn();

    renderKeys({ insert }).querySelector<HTMLButtonElement>("[aria-label='Negate']")!.click();
    expect(insert.mock.calls).toEqual([["-"]]);
  });

  test("opens the guide from ? without inserting", () => {
    const insert = vi.fn();
    const openSearchSyntax = vi.fn();

    renderKeys({ insert, openSearchSyntax }).querySelector<HTMLButtonElement>("[aria-label='Search Syntax']")!.click();
    expect([openSearchSyntax.mock.calls.length, insert.mock.calls.length]).toEqual([1, 0]);
  });

  test("never takes focus from the box on a tap", () => {
    const pointerdown = new Event("pointerdown", { bubbles: true, cancelable: true });

    renderKeys().querySelector("button")!.dispatchEvent(pointerdown);
    expect(pointerdown.defaultPrevented).toBe(true);
  });

  test("styles every class it sets", () => {
    expectClassesStyled(SearchSyntaxKeysClass, SEARCH_SYNTAX_KEYS_CSS);
  });
});
