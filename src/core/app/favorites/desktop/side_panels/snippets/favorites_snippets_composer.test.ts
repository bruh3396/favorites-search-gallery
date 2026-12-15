import { describe, expect, onTestFinished, test, vi } from "vitest";
import { MemoryConfirmer } from "@/adapters/memory/ports/confirmer/memory_confirmer";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { Signal } from "@/core/utils/reactive/signal";
import { Snippet } from "@/core/domain/snippet/snippet";
import { composeFavoritesSnippets } from "@/core/app/favorites/desktop/side_panels/snippets/favorites_snippets_composer";
import { createSnippet } from "@/testing/snippet";
import { render } from "@/core/ui/h/h";

interface Setup {
  element: HTMLElement;
  save: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  searchInNewTab: ReturnType<typeof vi.fn>;
  confirmer: MemoryConfirmer;
}

function setup(snippets: Snippet[]): Setup {
  const save = vi.fn(() => Promise.resolve());
  const remove = vi.fn(() => Promise.resolve());
  const searchInNewTab = vi.fn();
  const confirmer = new MemoryConfirmer();
  const { result: element } = render(document, () => composeFavoritesSnippets({
    snippetLibrary: {
      snippets: new Signal<readonly Snippet[]>(snippets),
      isNameTaken: () => false,
      save,
      remove,
      recordUse: vi.fn(() => Promise.resolve())
    },
    favoritesService: { getTagsStartingWith: () => [], countFavoritesWithTag: () => 0 },
    tagCategoryLibrary: { get: () => undefined },
    navigator: new MemoryNavigator(),
    favoritesWorkspace: { searchInNewTab },
    confirmer
  }));

  document.body.append(element);
  onTestFinished(() => element.remove());
  return { element, save, remove, searchInNewTab, confirmer };
}

function clickButton(element: HTMLElement, label: string): void {
  [...element.querySelectorAll("button")]
    .find(button => (button.getAttribute("aria-label") === label || button.textContent === label) && button.closest("[hidden]") === null)!
    .click();
}

function readField(element: HTMLElement, label: string): HTMLInputElement | HTMLTextAreaElement {
  const textField = [...element.querySelectorAll("label")].find(labelElement => labelElement.firstChild?.textContent === label)!;
  return textField.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea")!;
}

function typeInto(field: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  field.value = value;
  field.setSelectionRange(value.length, value.length);
  field.dispatchEvent(new Event("input", { bubbles: true }));
}

function readShownSuggestions(element: HTMLElement): string[] {
  return [...element.querySelectorAll("[role=option]")].filter(option => option.closest("[hidden]") === null).map(option => option.textContent);
}

describe("composeFavoritesSnippets", () => {
  test("suggests metatags for the word in a snippet's query", () => {
    const { element } = setup([]);

    clickButton(element, "New Snippet");
    typeInto(readField(element, "Query"), "sc");
    expect(readShownSuggestions(element)).toEqual(["score:>", "score:<", "score:"]);
  });

  test("accepts a highlighted suggestion on Enter instead of saving", () => {
    const { element, save } = setup([createSnippet({ name: "fruits", query: "apple" })]);

    clickButton(element, "Edit fruits");
    const queryField = readField(element, "Query");

    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: (_command: string, _showUi: unknown, text: string): boolean => {
        queryField.setRangeText(text, queryField.selectionStart!, queryField.selectionEnd!, "end");
        queryField.dispatchEvent(new Event("input", { bubbles: true }));
        return true;
      }
    });
    onTestFinished(() => {
      Reflect.deleteProperty(document, "execCommand");
    });
    typeInto(queryField, "apple sc");
    queryField.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    queryField.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
    expect([queryField.value, save.mock.calls]).toEqual(["apple score:<", []]);
  });

  test("saves an edited snippet under its previous name", () => {
    const { element, save } = setup([createSnippet({ name: "fruits", query: "apple" })]);

    clickButton(element, "Edit fruits");
    typeInto(readField(element, "Query"), "banana");
    clickButton(element, "Save");
    expect(save).toHaveBeenCalledWith({ name: "fruits", query: "banana" }, "fruits");
  });

  test("deletes a snippet from its form", () => {
    const { element, remove } = setup([createSnippet({ name: "fruits", query: "apple" })]);

    clickButton(element, "Edit fruits");
    clickButton(element, "Delete");
    expect(remove).toHaveBeenCalledWith(["fruits"]);
  });

  test("deletes selected snippets once the user confirms", () => {
    const { element, remove, confirmer } = setup([createSnippet({ name: "fruits" }), createSnippet({ name: "pets" })]);

    clickButton(element, "Select Snippets");
    clickButton(element, "Select All");
    clickButton(element, "Delete");
    expect([confirmer.questions, remove.mock.calls]).toEqual([["Delete 2 snippets?"], [[["fruits", "pets"]]]]);
  });

  test("searches a snippet's query in a new tab when its name is clicked", () => {
    const { element, searchInNewTab } = setup([createSnippet({ name: "fruits", query: "apple" })]);

    clickButton(element, "fruits");
    expect(searchInNewTab).toHaveBeenCalledWith("apple");
  });
});
