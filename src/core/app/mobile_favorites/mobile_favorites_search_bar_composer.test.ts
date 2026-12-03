import { describe, expect, onTestFinished, test, vi } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MobileFavoritesSearchBarClass } from "@/core/app/mobile_favorites/mobile_favorites_search_bar";
import { RecentSearchListClass } from "@/core/ui/components/recent_search_list/recent_search_list";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { Signal } from "@/core/utils/reactive/signal";
import { SuggestionListClass } from "@/core/ui/components/suggestion_list/suggestion_list";
import { composeMobileFavoritesSearchBar } from "@/core/app/mobile_favorites/mobile_favorites_search_bar_composer";
import { createStoredValue } from "@/testing/stored_value";
import { render } from "@/core/ui/h/h";

interface Setup {
  bar: HTMLElement;
  textarea: HTMLTextAreaElement;
  query: Signal<string>;
  history: MemoryHistory;
  submittedQueries: ReturnType<typeof createStoredValue<readonly string[]>>;
}

const RECENT_QUERIES = ["q1", "q2", "q3", "q4", "q5", "q6", "q7", "q8", "q9"];

function setup(recentQueries: readonly string[] = RECENT_QUERIES): Setup {
  const query = new Signal("cat");
  const favoritesSession = {
    query,
    submit: vi.fn((submittedQuery: string) => {
      query.value = submittedQuery;
    })
  } as unknown as FavoritesSession;
  const history = new MemoryHistory();
  const backStack = new BackStack({ history });
  const submittedQueries = createStoredValue<readonly string[]>(recentQueries);
  const { result: bar, dispose } = render(document, () => composeMobileFavoritesSearchBar({
    favoritesWorkspace: { activeFavoritesSession: new Signal(favoritesSession) },
    favoritesService: { getTagsStartingWith: prefix => ["fox", "foxes"].filter(tag => tag.startsWith(prefix)), countFavoritesWithTag: () => 3 },
    tagCategoryResolver: { resolveCommon: () => undefined },
    searchHistory: new SearchHistory({ limit: 25 }, { submittedQueries }),
    backStack,
    sizeObserver: new MemorySizeObserver()
  }));

  backStack.load();
  document.body.append(bar);
  onTestFinished(() => {
    dispose();
    bar.remove();
  });
  return { bar, textarea: bar.querySelector("textarea")!, query, history, submittedQueries };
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

function isTyping(bar: HTMLElement): boolean {
  return bar.hasAttribute("data-typing");
}

function showsAnyRow(bar: HTMLElement): boolean {
  return [...bar.querySelectorAll(`.${RecentSearchListClass.choice}, .${SuggestionListClass.row}`)].some(row => row.closest("[hidden]") === null);
}

function listRecentQueries(bar: HTMLElement): string[] {
  return [...bar.querySelectorAll(`.${RecentSearchListClass.choice}`)].map(choice => choice.textContent!);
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

  test("ignores a search of nothing", () => {
    const { bar, textarea, query } = setup();

    startTyping(bar);
    type(textarea, "   ");
    pressEnter(textarea);
    expect([query.value, isTyping(bar)]).toEqual(["cat", true]);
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
    const suggestedTexts = [...bar.querySelectorAll(`.${SuggestionListClass.text}`)].map(text => text.textContent);
    const wasShown = showsAnyRow(bar);

    type(textarea, "zzz");
    expect([suggestedTexts, wasShown, showsAnyRow(bar)]).toEqual([["fox", "foxes"], true, false]);
  });

  test("forgets its suggestions once typing stops", () => {
    const { bar, textarea, history } = setup();

    startTyping(bar);
    type(textarea, "fo");
    history.back(1);
    expect(bar.querySelectorAll(`.${SuggestionListClass.row}`).length).toBe(0);
  });
});
