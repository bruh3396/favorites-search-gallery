import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Favorite } from "@/core/features/favorites/favorite";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { QueryExpansion } from "@/core/features/query_expansion/query_expansion";
import { Signal } from "@/core/utils/reactive/signal";
import { Snippet } from "@/core/domain/snippet/snippet";
import { composeFavoritesQueryExpansion } from "@/core/app/favorites/query_expansion/favorites_query_expansion_composer";
import { render } from "@/core/ui/h/h";

interface Setup {
  element: HTMLElement;
  queryExpansion: QueryExpansion<Favorite>;
  searchInTab: ReturnType<typeof vi.fn>;
  copyText: Mock<(text: string, message: string) => void>;
  openDraftSnippet: Mock<(query: string) => void>;
}

interface SetupOptions {
  favoritesByQuery?: Readonly<Record<string, readonly Favorite[]>>;
  rankedTerms?: readonly string[];
  resolvePreviewUrl?: (media: Favorite["media"]) => string;
}

function setup({ favoritesByQuery = {}, rankedTerms = [], resolvePreviewUrl = (): string => "" }: SetupOptions = {}): Setup {
  const queryExpansion = new QueryExpansion<Favorite>({
    matchDocs: (query): readonly Favorite[] => favoritesByQuery[query] ?? [],
    associatedTermRanker: { rank: (): readonly string[] => rankedTerms, canReachMinCoOccurrence: (): boolean => true, canReachMinLift: (): boolean => true },
    tagCategoryLookup: (): undefined => undefined,
    docCount: new Signal(0)
  });
  const searchInTab = vi.fn();
  const copyText = vi.fn<(text: string, message: string) => void>();
  const openDraftSnippet = vi.fn<(query: string) => void>();
  const { result: element } = render(document, () => composeFavoritesQueryExpansion({
    queryExpansion,
    favoritesService: { getTagsStartingWith: () => [], countFavoritesWithTag: () => 0 },
    snippetLibrary: { snippets: new Signal<readonly Snippet[]>([]), recordUse: vi.fn(() => Promise.resolve()) },
    tagCategoryLibrary: { get: () => undefined },
    navigator: new MemoryNavigator(),
    remoteMedia: { resolvePreviewUrl },
    favoritesWorkspace: { activeTabId: new Signal("tab-1"), searchInTab },
    copyText,
    openDraftSnippet
  }));

  document.body.append(element);
  onTestFinished(() => element.remove());
  return { element, queryExpansion, searchInTab, copyText, openDraftSnippet };
}

function typeSeedTerms(element: HTMLElement, text: string): void {
  const input = element.querySelector<HTMLInputElement>("input[type=\"search\"]")!;

  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
}

describe("composeFavoritesQueryExpansion", () => {
  test("adds each typed tag as a seed term on Enter and clears the field", () => {
    const { element, queryExpansion } = setup();

    typeSeedTerms(element, "apple  *_pie");
    expect([queryExpansion.seedTerms.value, element.querySelector("input")!.value]).toEqual([["apple", "*_pie"], ""]);
  });

  test("searches the query in the active tab", () => {
    const { element, searchInTab } = setup();

    typeSeedTerms(element, "apple");
    [...element.querySelectorAll("button")].find(button => button.textContent === "Search")!.click();
    expect(searchInTab).toHaveBeenCalledWith("tab-1", "apple");
  });

  test("copies the query, announcing it", () => {
    const { element, copyText } = setup();

    typeSeedTerms(element, "apple");
    [...element.querySelectorAll("button")].find(button => button.textContent === "Copy")!.click();
    expect(copyText).toHaveBeenCalledExactlyOnceWith("apple", "Copied query");
  });

  test("opens the query as a draft snippet", () => {
    const { element, openDraftSnippet } = setup();

    typeSeedTerms(element, "apple");
    [...element.querySelectorAll("button")].find(button => button.textContent === "New Snippet")!.click();
    expect(openDraftSnippet).toHaveBeenCalledExactlyOnceWith("apple");
  });

  test("previews the selected tag's added favorites by their preview url", () => {
    const media = {} as Favorite["media"];
    const { element } = setup({
      favoritesByQuery: { apple: [{} as Favorite], pie: [{ media } as Favorite] },
      rankedTerms: ["pie"],
      resolvePreviewUrl: resolvedMedia => (resolvedMedia === media ? "https://example.com/pie.jpg" : "")
    });

    typeSeedTerms(element, "apple");
    expect([...element.querySelectorAll("img")].map(image => image.getAttribute("src"))).toContain("https://example.com/pie.jpg");
  });
});
