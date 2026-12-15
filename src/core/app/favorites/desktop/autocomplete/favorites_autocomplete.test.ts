import { FavoritesAutocomplete, createFavoritesAutocomplete } from "@/core/app/favorites/desktop/autocomplete/favorites_autocomplete";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { HELP_LINKS } from "@/core/app/shared/help_links";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { Signal } from "@/core/utils/reactive/signal";
import { Snippet } from "@/core/domain/snippet/snippet";
import { createSnippet } from "@/testing/snippet";

interface Setup {
  favoritesAutocomplete: FavoritesAutocomplete;
  popup: HTMLElement;
  navigator: MemoryNavigator;
}

interface SetupOptions {
  readonly hasSnippets?: boolean;
  readonly showsKeyHints?: boolean;
}

function setup({ hasSnippets = true, showsKeyHints = true }: SetupOptions = {}): Setup {
  const navigator = new MemoryNavigator();
  const snippetLibrary = {
    snippets: new Signal<readonly Snippet[]>([createSnippet({ name: "solos", query: "solo" })]), recordUse: (): Promise<void> => Promise.resolve()
  };
  const { result } = render(document, () => {
    const favoritesAutocomplete = createFavoritesAutocomplete({ showsKeyHints }, {
      favoritesService: {
        getTagsStartingWith: prefix => ["solo", "sole"].filter(tag => tag.startsWith(prefix)),
        countFavoritesWithTag: () => 1
      },
      ...hasSnippets ? { snippetLibrary } : {},
      tagCategoryLibrary: { get: () => undefined },
      navigator
    });
    return { favoritesAutocomplete, popup: h("div", {}, favoritesAutocomplete.popupChild) };
  });
  return { ...result, navigator };
}

function readShownSuggestions(popup: HTMLElement): string[] {
  return popup.querySelector("[hidden]") === null ? [...popup.querySelectorAll("[role=option]")].map(option => option.textContent) : [];
}

describe("createFavoritesAutocomplete", () => {
  test("shows suggestions for the word being typed, hiding them when there are none", () => {
    const { favoritesAutocomplete, popup } = setup();

    favoritesAutocomplete.textAssist.update("sol", 3);
    const typedSuggestions = readShownSuggestions(popup);

    favoritesAutocomplete.textAssist.update("", 0);
    expect([typedSuggestions.length > 0, readShownSuggestions(popup)]).toEqual([true, []]);
  });

  test("suggests snippets from its snippet library", () => {
    const { favoritesAutocomplete, popup } = setup();

    favoritesAutocomplete.textAssist.update("sol", 3);
    expect(readShownSuggestions(popup).some(suggestion => suggestion.includes("solos"))).toBe(true);
  });

  test("suggests no snippets without a snippet library", () => {
    const { favoritesAutocomplete, popup } = setup({ hasSnippets: false });

    favoritesAutocomplete.textAssist.update("sol", 3);
    expect(readShownSuggestions(popup).some(suggestion => suggestion.includes("solos"))).toBe(false);
  });

  test("follows the highlighted suggestion as the active descendant", () => {
    const { favoritesAutocomplete, popup } = setup();

    favoritesAutocomplete.textAssist.update("sol", 3);
    favoritesAutocomplete.textAssist.handleKey(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    expect(favoritesAutocomplete.activeDescendantElement.peek()).toBe(popup.querySelectorAll("[role=option]")[1]);
  });

  test("names the keys that accept a suggestion in its footer", () => {
    const { favoritesAutocomplete, popup } = setup();

    favoritesAutocomplete.textAssist.update("sol", 3);
    expect([...popup.querySelectorAll("kbd")].map(keyCap => keyCap.textContent)).toEqual(["Tab", "Shift+Tab"]);
  });

  test("names no keys when told not to show key hints", () => {
    const { favoritesAutocomplete, popup } = setup({ showsKeyHints: false });

    favoritesAutocomplete.textAssist.update("sol", 3);
    expect(popup.querySelectorAll("kbd")).toHaveLength(0);
  });

  test("opens the search syntax help from its footer", () => {
    const { favoritesAutocomplete, popup, navigator } = setup();

    favoritesAutocomplete.textAssist.update("sol", 3);
    [...popup.querySelectorAll("button")].find(button => button.textContent === HELP_LINKS.searchSyntax.label)!.click();
    expect(navigator.opened).toEqual([HELP_LINKS.searchSyntax.url]);
  });
});
