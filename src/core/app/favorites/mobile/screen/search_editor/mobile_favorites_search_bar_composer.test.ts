import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MobileFavoritesSearchBarClass } from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_bar";
import { MobileFavoritesSearchPageClass } from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_page";
import { MobileSuggestionListClass } from "@/core/app/favorites/mobile/screen/search_editor/mobile_suggestion_list";
import { RecentSearchListClass } from "@/core/app/favorites/mobile/screen/search_editor/recent_search_list";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { Signal } from "@/core/utils/reactive/signal";
import { composeMobileFavoritesSearchBar } from "@/core/app/favorites/mobile/screen/search_editor/mobile_favorites_search_bar_composer";
import { createStoredValue } from "@/testing/stored_value";
import { render } from "@/core/ui/h/h";

interface Setup {
  bar: HTMLElement;
  textarea: HTMLTextAreaElement;
  query: Signal<string>;
  history: MemoryHistory;
  backStack: BackStack;
  submittedQueries: ReturnType<typeof createStoredValue<readonly string[]>>;
  newSearchRequests: Emitter<void>;
  searchInNewTab: Mock<(query: string) => string>;
  searchSyntaxOpen: Signal<boolean>;
}

const RECENT_QUERIES = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9"];

function setup(recentQueries: readonly string[] = RECENT_QUERIES): Setup {
  const query = new Signal("cat");
  const favoritesSearch = {
    query,
    submit: vi.fn((submittedQuery: string) => {
      query.value = submittedQuery;
    })
  } as unknown as FavoritesSearch;
  const history = new MemoryHistory();
  const backStack = new BackStack({ history });
  const submittedQueries = createStoredValue<readonly string[]>(recentQueries);
  const newSearchRequests = new Emitter<void>();
  const searchInNewTab = vi.fn<(query: string) => string>(() => "tab-2");
  const searchSyntaxOpen = new Signal(false);
  const { result: bar, dispose } = render(document, () => composeMobileFavoritesSearchBar({
    favoritesWorkspace: { activeFavoritesSearch: new Signal(favoritesSearch), searchInNewTab },
    favoritesService: { getTagsStartingWith: prefix => ["fox", "foxes"].filter(tag => tag.startsWith(prefix)), countFavoritesWithTag: () => 3 },
    tagCategoryLibrary: { get: () => undefined },
    searchHistory: new SearchHistory({ limit: 25 }, { submittedQueries }),
    backStack,
    sizeObserver: new MemorySizeObserver(),
    newSearchRequests,
    searchSyntaxOpen,
    openSearchSyntax: () => backStack.openLayer(searchSyntaxOpen)
  }));

  backStack.load();
  document.body.append(bar);
  onTestFinished(() => {
    dispose();
    bar.remove();
  });
  return { bar, textarea: bar.querySelector("textarea")!, query, history, backStack, submittedQueries, newSearchRequests, searchInNewTab, searchSyntaxOpen };
}

function startTyping(bar: HTMLElement): void {
  bar.querySelector<HTMLElement>(`.${MobileFavoritesSearchBarClass.query}`)!.click();
}

function type(textarea: HTMLTextAreaElement, value: string): void {
  textarea.value = value;
  textarea.setSelectionRange(value.length, value.length);
  textarea.dispatchEvent(new Event("input", { bubbles: true }));
}

function pressEnter(textarea: HTMLTextAreaElement): void {
  textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
}

function openSearchPage(bar: HTMLElement): void {
  bar.querySelector<HTMLElement>("[aria-label='Expand']")!.click();
}

function getPageTextarea(bar: HTMLElement): HTMLTextAreaElement {
  return bar.querySelector(`.${MobileFavoritesSearchPageClass.root} textarea`)!;
}

function isTyping(bar: HTMLElement): boolean {
  return bar.hasAttribute("data-typing");
}

function getDock(bar: HTMLElement): HTMLElement {
  return bar.querySelector(`.${MobileFavoritesSearchBarClass.dock}`)!;
}

function showsAnyRow(bar: HTMLElement): boolean {
  const rows = getDock(bar).querySelectorAll(`.${RecentSearchListClass.choice}, .${MobileSuggestionListClass.row}`);
  return [...rows].some(row => row.closest("[hidden]") === null);
}

function listRecentQueries(bar: HTMLElement): string[] {
  return [...getDock(bar).querySelectorAll(`.${RecentSearchListClass.choice}`)].map(choice => choice.textContent!);
}

describe("composeMobileFavoritesSearchBar", () => {
  test("shows the active search collapsed", () => {
    const { bar } = setup();

    expect(bar.querySelector(`.${MobileFavoritesSearchBarClass.query}`)!.getAttribute("aria-description")).toBe("cat");
  });

  test("starts typing from the active search, as a layer Back closes", () => {
    const { bar, textarea, history } = setup();

    startTyping(bar);
    const typingStarted = [isTyping(bar), textarea.value, [...history.depths]];

    history.back(1);
    expect([typingStarted, isTyping(bar)]).toEqual([[true, "cat", [0, 1]], false]);
  });

  test("searches the typed text, remembers it, and stops typing", () => {
    const { bar, textarea, query, history, submittedQueries } = setup([]);

    startTyping(bar);
    type(textarea, "fox wolf");
    pressEnter(textarea);
    expect([query.value, submittedQueries.peek(), isTyping(bar), history.depths]).toEqual(["fox wolf", ["fox wolf"], false, [0]]);
  });

  test("searches nothing for every favorite, remembering nothing", () => {
    const { bar, textarea, query, submittedQueries } = setup([]);

    startTyping(bar);
    type(textarea, "   ");
    pressEnter(textarea);
    expect([query.value, submittedQueries.peek(), isTyping(bar)]).toEqual(["   ", [], false]);
  });

  test("stops typing on a tap outside the box", () => {
    const { bar, history } = setup();

    startTyping(bar);
    bar.querySelector<HTMLElement>(`.${MobileFavoritesSearchBarClass.scrim}`)!.click();
    expect([isTyping(bar), history.depths]).toEqual([false, [0]]);
  });

  test("lists the 8 most recent searches while nothing is typed", () => {
    const { bar, textarea } = setup();

    startTyping(bar);
    type(textarea, "");
    expect([showsAnyRow(bar), listRecentQueries(bar)]).toEqual([true, RECENT_QUERIES.slice(0, 8)]);
  });

  test("hides the panel with nothing typed and no recent searches", () => {
    const { bar, textarea } = setup([]);

    startTyping(bar);
    type(textarea, "");
    expect(showsAnyRow(bar)).toBe(false);
  });

  test("searches a recent search when it's chosen", () => {
    const { bar, textarea, query } = setup();

    startTyping(bar);
    type(textarea, "");
    bar.querySelector<HTMLElement>(`.${RecentSearchListClass.choice}`)!.click();
    expect([query.value, isTyping(bar)]).toEqual(["q1", false]);
  });

  test("fills a recent search in for editing, ready for the next word", () => {
    const { bar, textarea } = setup();

    startTyping(bar);
    type(textarea, "");
    bar.querySelector<HTMLElement>("[aria-label='Edit Before Searching']")!.click();
    expect([textarea.value, isTyping(bar)]).toEqual(["q1 ", true]);
  });

  test("suggests tags and metatags for the word being typed, shown only while there are some", () => {
    const { bar, textarea } = setup();

    startTyping(bar);
    type(textarea, "fo");
    const suggestedTexts = [...bar.querySelectorAll(`.${MobileSuggestionListClass.text}`)].map(text => text.textContent);
    const wasShown = showsAnyRow(bar);

    type(textarea, "zzz");
    expect([suggestedTexts, wasShown, showsAnyRow(bar)]).toEqual([["fox", "foxes"], true, false]);
  });

  test("opens the full-screen search page on the typed text, as a layer Back closes back to the search bar", () => {
    const { bar, textarea, history } = setup();

    startTyping(bar);
    type(textarea, "fox");
    openSearchPage(bar);
    const pageTextarea = getPageTextarea(bar);
    const opened = [pageTextarea.value, document.activeElement === pageTextarea, [...history.depths]];

    type(pageTextarea, "fox wolf");
    history.back(1);
    expect([opened, [isTyping(bar), textarea.value, document.activeElement === textarea, history.depths]])
      .toEqual([["fox", true, [0, 1, 2]], [true, "fox wolf", true, [0, 1]]]);
  });

  test("searches from the search page, closing it and the search bar in one step back", () => {
    const { bar, textarea, query, history } = setup();

    startTyping(bar);
    openSearchPage(bar);
    type(getPageTextarea(bar), "fox wolf");
    pressEnter(getPageTextarea(bar));
    expect([query.value, isTyping(bar), history.depths]).toEqual(["fox wolf", false, [0]]);
    expect(document.activeElement).not.toBe(textarea);
  });

  test("searches from the search page's Search button and closes it from its Back button", () => {
    const { bar, query, history } = setup();
    const page = bar.querySelector<HTMLElement>(`.${MobileFavoritesSearchPageClass.root}`)!;

    startTyping(bar);
    openSearchPage(bar);
    page.querySelector<HTMLElement>("[aria-label='Back']")!.click();
    const closedDepths = [...history.depths];

    openSearchPage(bar);
    type(getPageTextarea(bar), "wolf");
    [...page.querySelectorAll<HTMLElement>("button")].find(button => button.textContent === "Search")!.click();
    expect([closedDepths, query.value, isTyping(bar), history.depths]).toEqual([[0, 1], "wolf", false, [0]]);
  });

  test("types a new search into an empty box, taking the requesting layer's place in history", () => {
    const { bar, textarea, history, backStack, newSearchRequests } = setup();
    const closeDrawer = vi.fn();

    backStack.push(closeDrawer);
    newSearchRequests.emit();
    const composing = [isTyping(bar), textarea.value, closeDrawer.mock.calls.length, [...history.depths]];

    history.back(1);
    expect([composing, isTyping(bar), history.depths]).toEqual([[true, "", 1, [0, 1]], false, [0]]);
  });

  test("searches a new search in a new tab, leaving the active search as it was", () => {
    const { bar, textarea, query, history, submittedQueries, newSearchRequests, searchInNewTab } = setup([]);

    newSearchRequests.emit();
    type(textarea, "wolf");
    pressEnter(textarea);
    expect([searchInNewTab.mock.calls, query.value, submittedQueries.peek(), isTyping(bar), history.depths])
      .toEqual([[["wolf"]], "cat", ["wolf"], false, [0]]);
  });

  test("searches the active search again after a new search ends", () => {
    const { bar, textarea, query, history, newSearchRequests, searchInNewTab } = setup([]);

    newSearchRequests.emit();
    history.back(1);
    startTyping(bar);
    type(textarea, "fox");
    pressEnter(textarea);
    expect([searchInNewTab.mock.calls.length, query.value]).toEqual([0, "fox"]);
  });

  test("lets go of the box while Search Syntax is open over it, and takes it back with the text kept once Back closes it", () => {
    const { bar, textarea, history, searchSyntaxOpen } = setup();

    startTyping(bar);
    type(textarea, "fox");
    bar.querySelector<HTMLElement>("[aria-label='Search Syntax']")!.click();
    const opened = [searchSyntaxOpen.value, document.activeElement === textarea, [...history.depths]];

    history.back(1);
    expect([opened, [isTyping(bar), textarea.value, document.activeElement === textarea, history.depths]])
      .toEqual([[true, false, [0, 1, 2]], [true, "fox", true, [0, 1]]]);
  });

  test("lets go of the search page's box while Search Syntax is open over it", () => {
    const { bar, history } = setup();

    startTyping(bar);
    openSearchPage(bar);
    getPageTextarea(bar).closest("section")!.querySelector<HTMLElement>("[aria-label='Search Syntax']")!.click();
    const wasFocused = document.activeElement === getPageTextarea(bar);

    history.back(1);
    expect([wasFocused, document.activeElement === getPageTextarea(bar)]).toEqual([false, true]);
  });

  test("forgets its suggestions once typing stops", () => {
    const { bar, textarea, history } = setup();

    startTyping(bar);
    type(textarea, "fo");
    history.back(1);
    expect(bar.querySelectorAll(`.${MobileSuggestionListClass.row}`).length).toBe(0);
  });
});
