import { describe, expect, onTestFinished, test } from "vitest";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryHistory } from "@/adapters/memory/ports/history/memory_history";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MobileSearchBarClass } from "@/core/app/shared/search_editor/mobile_search_bar";
import { MobileSearchPageClass } from "@/core/app/shared/search_editor/mobile_search_page";
import { MobileSuggestionListClass } from "@/core/app/shared/search_editor/mobile_suggestion_list";
import { RecentSearchListClass } from "@/core/app/shared/search_editor/recent_search_list";
import { SearchHistory } from "@/core/utils/collection/search_history";
import { composeMobilePostListSearchBar } from "@/core/app/post_list/mobile/screen/mobile_post_list_search_bar_composer";
import { createStoredValue } from "@/testing/stored_value";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

interface Setup {
  bar: HTMLElement;
  textarea: HTMLTextAreaElement;
  history: MemoryHistory;
  navigator: MemoryNavigator;
  scheduler: MemoryScheduler;
  submittedQueries: ReturnType<typeof createStoredValue<readonly string[]>>;
}

function setup(recentQueries: readonly string[] = []): Setup {
  const history = new MemoryHistory();
  const backStack = new BackStack({ history });
  const navigator = new MemoryNavigator();
  const scheduler = new MemoryScheduler();
  const submittedQueries = createStoredValue<readonly string[]>(recentQueries);
  const { result: bar, dispose } = render(document, () => composeMobilePostListSearchBar({ searchQuery: "cat" }, {
    remoteTagSuggestions: new MemoryRemoteTagSuggestions({ remoteTagSuggestions: [{ tagName: "fox", postCount: 9 }, { tagName: "foxes" }] }),
    scheduler,
    searchHistory: new SearchHistory({ limit: 25 }, { submittedQueries }),
    remotePages: new MemoryRemotePages(new MemoryClient([])),
    navigator,
    backStack,
    sizeObserver: new MemorySizeObserver()
  }));

  backStack.load();
  document.body.append(bar);
  onTestFinished(() => {
    dispose();
    bar.remove();
  });
  return { bar, textarea: bar.querySelector("textarea")!, history, navigator, scheduler, submittedQueries };
}

function startTyping(bar: HTMLElement): void {
  bar.querySelector<HTMLElement>(`.${MobileSearchBarClass.query}`)!.click();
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

describe("composeMobilePostListSearchBar", () => {
  test("shows the page's search collapsed, under the Search Posts label", () => {
    const { bar } = setup();
    const query = bar.querySelector(`.${MobileSearchBarClass.query}`)!;

    expect([query.getAttribute("aria-description"), bar.querySelector("textarea")!.getAttribute("aria-label")]).toEqual(["cat", "Search Posts"]);
  });

  test("starts typing from the page's search, as a layer Back closes", () => {
    const { bar, textarea, history } = setup();

    startTyping(bar);
    const typingStarted = [isTyping(bar), textarea.value, [...history.depths]];

    history.back(1);
    expect([typingStarted, isTyping(bar)]).toEqual([[true, "cat", [0, 1]], false]);
  });

  test("goes to the typed search's page, remembering it", () => {
    const { bar, textarea, navigator, submittedQueries } = setup();

    startTyping(bar);
    type(textarea, "fox wolf");
    pressEnter(textarea);
    expect([navigator.navigated, submittedQueries.peek()]).toEqual([["#search-fox%20wolf"], ["fox wolf"]]);
  });

  test("goes to a recent search when it's chosen while nothing is typed", () => {
    const { bar, textarea, navigator } = setup(["wolf"]);

    startTyping(bar);
    type(textarea, "");
    bar.querySelector<HTMLElement>(`.${RecentSearchListClass.choice}`)!.click();
    expect(navigator.navigated).toEqual(["#search-wolf"]);
  });

  test("suggests the site's tags for the word being typed", async() => {
    const { bar, textarea, scheduler } = setup();

    startTyping(bar);
    type(textarea, "fo");
    scheduler.advance(0);
    await flushMicrotasks();
    expect([...bar.querySelectorAll(`.${MobileSuggestionListClass.text}`)].map(text => text.textContent)).toEqual(["fox", "foxes"]);
  });

  test("searches from the full-screen search page", () => {
    const { bar, navigator } = setup();

    startTyping(bar);
    bar.querySelector<HTMLElement>("[aria-label='Expand']")!.click();
    const pageTextarea = bar.querySelector<HTMLTextAreaElement>(`.${MobileSearchPageClass.root} textarea`)!;

    type(pageTextarea, "wolf");
    pressEnter(pageTextarea);
    expect(navigator.navigated).toEqual(["#search-wolf"]);
  });

  test("stops typing on a tap outside the box", () => {
    const { bar, history } = setup();

    startTyping(bar);
    bar.querySelector<HTMLElement>(`.${MobileSearchBarClass.scrim}`)!.click();
    expect([isTyping(bar), history.depths]).toEqual([false, [0]]);
  });

  test("fills a recent search in for editing, ready for the next word", () => {
    const { bar, textarea } = setup(["wolf"]);

    startTyping(bar);
    type(textarea, "");
    bar.querySelector<HTMLElement>("[aria-label='Edit Before Searching']")!.click();
    expect([textarea.value, isTyping(bar)]).toEqual(["wolf ", true]);
  });

  test("closes the search page from its Back button and searches from its Search button", () => {
    const { bar, history, navigator } = setup();
    const page = bar.querySelector<HTMLElement>(`.${MobileSearchPageClass.root}`)!;

    startTyping(bar);
    bar.querySelector<HTMLElement>("[aria-label='Expand']")!.click();
    page.querySelector<HTMLElement>("[aria-label='Back']")!.click();
    const closedDepths = [...history.depths];

    bar.querySelector<HTMLElement>("[aria-label='Expand']")!.click();
    type(page.querySelector("textarea")!, "wolf");
    [...page.querySelectorAll<HTMLElement>("button")].find(button => button.textContent === "Search")!.click();
    expect([closedDepths, navigator.navigated]).toEqual([[0, 1], ["#search-wolf"]]);
  });

  test("offers the syntax keys but no syntax guide", () => {
    const { bar } = setup();

    startTyping(bar);
    expect([bar.querySelector("[aria-label='Or']") !== null, bar.querySelector("[aria-label='Search Syntax']")]).toEqual([true, null]);
  });
});
