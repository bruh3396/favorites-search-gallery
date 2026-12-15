import { DEFAULT_SEARCH_HISTORY_CONFIGURATION, SearchHistory } from "@/core/utils/collection/search_history";
import { FavoritesTab, createFavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { CountBadgeClass } from "@/core/ui/components/desktop/count_badge/count_badge";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesCollection } from "@/core/features/favorites/collection/favorites_collection";
import { FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { FavoritesLoadState } from "@/core/features/favorites/load/favorites_load_state";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSearchPanelClass } from "@/core/app/favorites/desktop/search_panel/favorites_search_panel";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { KeyBindings } from "@/core/ui/key_bindings/key_bindings";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MediaItem } from "@/core/domain/media/media_item";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Post } from "@/core/domain/post/post";
import { Signal } from "@/core/utils/reactive/signal";
import { Size } from "@/core/utils/geometry/size";
import { Snippet } from "@/core/domain/snippet/snippet";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TERM_GROUP_ASPECT_RATIO } from "@/core/app/favorites/desktop/search_panel/term_group/term_group_aspect_ratio";
import { TermGroupCellClass } from "@/core/app/favorites/desktop/search_panel/term_group/term_group_cell";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { VirtualGridClass } from "@/core/ui/virtual_grid/virtual_grid";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { buildFavoritesSearch } from "@/core/features/favorites/testing/favorites_search_builder";
import { composeFavoritesSearchPanel } from "@/core/app/favorites/desktop/search_panel/favorites_search_panel_composer";
import { createPost } from "@/testing/post";
import { createSnippet } from "@/testing/snippet";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { doNothing } from "@/core/utils/function/function_utilities";
import { render } from "@/core/ui/h/h";

const SHOWN_SIZE: Size = { width: 1_000, height: 1_000 };
const LONGER_THAN_HOVER_DELAYS = 1_000;
const GROUPED_TAGS = ["painter"];

interface Setup {
  element: HTMLElement;
  dispose: () => void;
  favoritesSearch: FavoritesSearch;
  favoritesTab: FavoritesTab;
  sizeObserver: MemorySizeObserver;
  tagCategoryGroupable: Milestone;
  watched: Set<Element>;
  scrollContainers: (Element | null)[];
  openLightbox: Mock<(favorite: Favorite) => boolean>;
  prefetchLightbox: Mock<(favorite: Favorite) => void>;
  cancelLightboxPrefetch: Mock<() => void>;
  scheduler: MemoryScheduler;
  navigator: MemoryNavigator;
  searchHistory: SearchHistory;
  keyBindings: Signal<Pick<KeyBindings<FavoritesCommand>, "toggleSearchOptions">>;
  favoritesActions: { add: Mock<(postId: string) => Promise<"added">>; remove: Mock<(postId: string) => Promise<boolean>> };
}

interface SetupOptions {
  userOwnsFavorites?: boolean;
  snippets?: Snippet[];
  layout?: GridLayoutKind;
  groupedTags?: readonly string[];
}

function setup(posts: Post[] = [], { userOwnsFavorites = true, snippets = [], layout, groupedTags = GROUPED_TAGS }: SetupOptions = {}): Setup {
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const { grid: favoritesGridPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites"]).favorites;
  const { favoritesSearchOptionsVisible } = createStoredTree(
    FAVORITES_APP_STORAGE_SCHEMA.state,
    new MemoryLocalKeyedValues(),
    ["favoritesSearchOptionsVisible"]
  );

  favoritesSearchOptionsVisible.set(true);
  const watched = new Set<Element>();
  const scrollContainers: (Element | null)[] = [];
  const visibilityObserver: VisibilityObserver = {
    observe: (element, scrollContainer) => {
      watched.add(element);
      scrollContainers.push(scrollContainer);
      return (): void => {
        watched.delete(element);
      };
    }
  };
  const openLightbox = vi.fn<(favorite: Favorite) => boolean>(() => true);
  const prefetchLightbox = vi.fn<(favorite: Favorite) => void>();
  const cancelLightboxPrefetch = vi.fn<() => void>();
  const navigator = new MemoryNavigator();
  const searchHistory = new SearchHistory(DEFAULT_SEARCH_HISTORY_CONFIGURATION, {
    submittedQueries: new KeyedStoredValue<readonly string[]>(
      { key: "submittedQueries", defaultValue: [] },
      { storedValueStorage: new MemoryLocalKeyedValues() }
    )
  });

  if (layout !== undefined) {
    favoritesGridPreferences.layout.set(layout);
  }
  favoritesSearchIndex.rebuild(new FavoritesCollection(new StringInterner()).append(posts));
  const favoritesSearch = buildFavoritesSearch(favoritesSearchIndex);

  favoritesSearch.start();
  const scheduler = new MemoryScheduler();
  const sizeObserver = new MemorySizeObserver();
  const keyBindings = new Signal<Pick<KeyBindings<FavoritesCommand>, "toggleSearchOptions">>({ toggleSearchOptions: ["o"] });
  const favoritesActions = {
    add: vi.fn<(postId: string) => Promise<"added">>(() => Promise.resolve("added")),
    remove: vi.fn<(postId: string) => Promise<boolean>>(() => Promise.resolve(true))
  };
  const tagCategoryGroupable = new Milestone();
  const favoritesTab = createFavoritesTab({ pageSize: 2 }, favoritesSearch);
  const { result: element, dispose } = render(document, () => composeFavoritesSearchPanel(favoritesTab, { userOwnsFavorites }, {
    favoritesService: {
      loadState: new Signal<FavoritesLoadState>({ phase: "starting" }),
      searchable: new Milestone(),
      tagCategoryGroupable,
      hydrated: new Emitter<Favorite>(),
      getTagsStartingWith: prefix => favoritesSearchIndex.getTagsStartingWith(prefix),
      countFavoritesWithTag: tag => favoritesSearchIndex.countFavoritesWithTag(tag),
      isFavorited: () => true,
      actions: favoritesActions,
      groupFavoritesByTag: (_tagCategory, favorites) => favoritesSearchIndex.groupFavoritesByTag(groupedTags, favorites)
    },
    favoritesGridPreferences,
    favoritesSearchOptionsVisible,
    keyBindings,
    searchHistory,
    favoriteAspectRatioRecorder: { aspectRatios: [] },
    visibilityObserver,
    sizeObserver,
    scheduler,
    pinnedPostIds: new Signal<ReadonlySet<string>>(new Set()),
    thumbnailLoader: { load: () => new Promise<undefined>(() => undefined), prefetch: doNothing },
    paused: new Signal(false),
    remoteMedia: new MemoryRemoteMedia(),
    remotePages: new MemoryRemotePages(new MemoryClient([])),
    navigator,
    openLightbox,
    openSplitViewTab: vi.fn(),
    openActiveTab: vi.fn(),
    searchInMatchingTab: vi.fn(),
    copyText: vi.fn(),
    prefetchLightbox,
    cancelLightboxPrefetch,
    postActions: { openOriginal: vi.fn(), openPostPage: vi.fn(), download: vi.fn(), copyId: vi.fn() },
    snippetLibrary: { snippets: new Signal(snippets), recordUse: vi.fn(() => Promise.resolve()) },
    tagCategoryLibrary: { get: () => undefined },
    mediaResolver: { corrected: new Emitter<MediaItem>(), readMedia: () => undefined }
  }));

  for (const sized of element.querySelectorAll(`.${FavoritesSearchPanelClass.body}, .${VirtualGridClass.root}`)) {
    sizeObserver.resize(sized, SHOWN_SIZE);
  }
  return {
    element, dispose, favoritesSearch, favoritesTab, sizeObserver, tagCategoryGroupable, watched, scrollContainers, openLightbox, prefetchLightbox,
    cancelLightboxPrefetch, scheduler, navigator, searchHistory, keyBindings, favoritesActions
  };
}

function createPosts(postCount: number): Post[] {
  return Array.from({ length: postCount }, (_, index) => createPost({ id: String(index + 1) }));
}

function readCount(element: HTMLElement): string {
  return element.querySelector(`.${FavoritesSearchPanelClass.count}`)!.textContent!;
}

function queryTileLinks(element: HTMLElement): HTMLAnchorElement[] {
  return [...element.querySelectorAll<HTMLAnchorElement>(`.${VirtualGridClass.root} .${TileClass.link}`)];
}

function readShownPostUrls(element: HTMLElement): string[] {
  return queryTileLinks(element).map(link => {
    link.dispatchEvent(new Event("pointerdown"));
    return link.getAttribute("href")!;
  });
}

describe("composeFavoritesSearchPanel", () => {
  test("links each favorite's tile to its post's page", () => {
    const { element } = setup([createPost({ id: "1" })]);

    expect(readShownPostUrls(element)).toEqual(["#post-1"]);
  });

  test("shapes each favorite's tile after its post's size", () => {
    const { element } = setup([createPost({ id: "1", width: 300, height: 200 })]);
    const tile = queryTileLinks(element)[0].closest<HTMLElement>(`.${TileClass.root}`)!;

    expect(tile.style.getPropertyValue("--fsg-Tile-aspect-ratio")).toBe("1.5");
  });

  test("shows every matching favorite in one grid, across pages", () => {
    const { element } = setup([createPost({ id: "1" }), createPost({ id: "2" }), createPost({ id: "3" })]);

    expect(readShownPostUrls(element)).toEqual(["#post-1", "#post-2", "#post-3"]);
  });

  test("hides the scrubber while the grid fits without scrolling, even across several pages", () => {
    const { element: fittingElement } = setup([createPost({ id: "1" }), createPost({ id: "2" }), createPost({ id: "3" })]);
    const { element: scrollingElement } = setup(createPosts(200));
    const isScrubberHidden = (element: HTMLElement): boolean => element.querySelector<HTMLElement>("[role=scrollbar]")!.closest("[hidden]") !== null;

    expect([isScrubberHidden(fittingElement), isScrubberHidden(scrollingElement)]).toEqual([true, false]);
  });

  test("labels the scrubber with the page under it, reaching the last page at the bottom", () => {
    const { element } = setup(createPosts(200));
    const scrubber = element.querySelector<HTMLElement>("[role=scrollbar]")!;
    const listShownLabels = (): (string | null)[] => [...scrubber.querySelectorAll<HTMLElement>("*")]
      .filter(descendant => !descendant.hidden && descendant.textContent !== "")
      .map(descendant => descendant.textContent);

    scrubber.dispatchEvent(new PointerEvent("pointermove", { clientY: 1_000 }));
    expect(listShownLabels()).toEqual(["Page 100"]);
  });

  test("scrolls the grid to where the scrubber is dragged", () => {
    const { element, dispose, scheduler } = setup(createPosts(200));
    const scrubber = element.querySelector<HTMLElement>("[role=scrollbar]")!;
    let scrollTop = 0;

    onTestFinished(dispose);

    Object.defineProperty(element.querySelector(`.${FavoritesSearchPanelClass.body}`)!, "scrollTop", {
      configurable: true,
      get: () => scrollTop,
      set: (top: number) => {
        scrollTop = top;
      }
    });
    scrubber.setPointerCapture = vi.fn();
    scrubber.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, button: 0, clientY: 1_000, bubbles: true, cancelable: true }));
    scheduler.runFrame();
    expect(scrollTop).toBeGreaterThan(0);
  });

  test("shows an unlabeled scrubber over the groups while the tab is grouped, scrolling them when dragged", () => {
    const groupedTags = Array.from({ length: 200 }, (_, index) => `artist_${index}`);
    const { element, dispose, favoritesTab, sizeObserver, tagCategoryGroupable, scheduler } = setup([createPost({ id: "1", tags: groupedTags.join(" ") })], {
      groupedTags
    });
    let scrollTop = 0;

    onTestFinished(dispose);
    tagCategoryGroupable.reach();
    favoritesTab.groupedTagCategory.value = "artist";

    for (const sized of element.querySelectorAll(`.${FavoritesSearchPanelClass.body}, .${VirtualGridClass.root}`)) {
      sizeObserver.resize(sized, SHOWN_SIZE);
    }
    const scrubber = element.querySelector<HTMLElement>("[role=scrollbar]")!;

    Object.defineProperty(element.querySelector(`.${FavoritesSearchPanelClass.body}`)!, "scrollTop", {
      configurable: true,
      get: () => scrollTop,
      set: (top: number) => {
        scrollTop = top;
      }
    });
    scrubber.setPointerCapture = vi.fn();
    scrubber.dispatchEvent(new PointerEvent("pointermove", { clientY: 1_000 }));
    scrubber.dispatchEvent(new PointerEvent("pointerdown", { pointerId: 1, button: 0, clientY: 1_000, bubbles: true, cancelable: true }));
    scheduler.runFrame();
    expect([scrubber.closest("[hidden]"), scrubber.textContent, scrollTop > 0]).toEqual([null, "", true]);
  });

  test("opens the clicked favorite in the lightbox", () => {
    const { element, openLightbox } = setup([createPost({ id: "1" })]);

    queryTileLinks(element)[0].click();
    expect(openLightbox.mock.calls.map(([favorite]) => favorite.id)).toEqual(["1"]);
  });

  test("prefetches the lightbox for the favorite the pointer rests on", () => {
    const { element, scheduler, prefetchLightbox } = setup([createPost({ id: "1" })]);

    element.querySelector(`.${VirtualGridClass.cell}`)!.dispatchEvent(new Event("pointerenter"));
    scheduler.advance(LONGER_THAN_HOVER_DELAYS);
    expect(prefetchLightbox.mock.calls.map(([favorite]) => favorite.id)).toEqual(["1"]);
  });

  test("cancels the lightbox prefetch once the panel scrolls", () => {
    const { element, cancelLightboxPrefetch } = setup([createPost({ id: "1" })]);

    element.querySelector(`.${FavoritesSearchPanelClass.body}`)!.dispatchEvent(new Event("scroll"));
    expect(cancelLightboxPrefetch).toHaveBeenCalledOnce();
  });

  test("removes and re-adds a favorite as its tile's heart is clicked", () => {
    const { element, favoritesActions } = setup([createPost({ id: "1" })]);
    const heart = element.querySelector<HTMLButtonElement>(`.${TileClass.root} button[aria-label="Favorite"]`)!;

    heart.click();
    heart.click();
    expect([favoritesActions.remove.mock.calls, favoritesActions.add.mock.calls]).toEqual([[["1"]], [["1"]]]);
  });

  test("suggests metatags for the word in the search box", () => {
    const { element } = setup();
    const textarea = element.querySelector<HTMLTextAreaElement>("search textarea")!;

    textarea.value = "sc";
    textarea.dispatchEvent(new Event("input"));
    expect([...element.querySelectorAll("[role=option]")].map(option => option.textContent)).toEqual(["score:>", "score:<", "score:"]);
  });

  test("suggests snippets before the metatags", () => {
    const { element } = setup([], { snippets: [createSnippet({ name: "scenery", query: "landscape" })] });
    const textarea = element.querySelector<HTMLTextAreaElement>("search textarea")!;

    textarea.value = "sc";
    textarea.dispatchEvent(new Event("input"));
    expect([...element.querySelectorAll("[role=option]")].map(option => option.textContent)).toEqual(["scenerylandscape", "score:>", "score:<", "score:"]);
  });

  test("suggests the favorites' tags after the metatags, most used first", () => {
    const { element } = setup([createPost({ id: "1", tags: "scarf sc_tag" }), createPost({ id: "2", tags: "sc_tag" })]);
    const textarea = element.querySelector<HTMLTextAreaElement>("search textarea")!;

    textarea.value = "sc";
    textarea.dispatchEvent(new Event("input"));
    expect([...element.querySelectorAll("[role=option]")].map(option => option.textContent)).toEqual(["score:>", "score:<", "score:", "sc_tag2", "scarf1"]);
  });

  test("offers what follows a suggestion accepted with Tab", () => {
    const { element } = setup();
    const textarea = element.querySelector<HTMLTextAreaElement>("search textarea")!;

    Object.defineProperty(document, "execCommand", {
      configurable: true,
      value: (_command: string, _showUi: unknown, text: string): boolean => {
        textarea.setRangeText(text, textarea.selectionStart, textarea.selectionEnd, "end");
        textarea.dispatchEvent(new Event("input"));
        return true;
      }
    });
    onTestFinished(() => {
      Reflect.deleteProperty(document, "execCommand");
    });
    textarea.value = "cat sc";
    textarea.dispatchEvent(new Event("input"));
    textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", cancelable: true }));
    expect([textarea.value, element.querySelectorAll("[role=option]").length]).toEqual(["cat score:>", 0]);
  });

  test("points the search box at the highlighted suggestion", () => {
    const { element } = setup();
    const textarea = element.querySelector<HTMLTextAreaElement>("search textarea")!;

    document.body.append(element);
    onTestFinished(() => element.remove());
    textarea.value = "sc";
    textarea.dispatchEvent(new Event("input"));
    textarea.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true }));
    expect(textarea.ariaActiveDescendantElement).toBe(element.querySelectorAll("[role=option]")[1]);
  });

  test("colors grouping operators in the search box by depth, leaving a stray ) and a top-level ~ plain", () => {
    const { element } = setup();
    const textarea = element.querySelector<HTMLTextAreaElement>("search textarea")!;

    textarea.value = "a ~ b ) ( c -( d ) ~ e )";
    textarea.dispatchEvent(new Event("input"));
    const coloredOperators = [...element.querySelectorAll<HTMLElement>("search div[aria-hidden=true] span")].map(span => [span.textContent, span.dataset.tone]);

    expect(coloredOperators).toEqual([["(", "0"], ["-(", "1"], [")", "1"], ["~", "0"], [")", "0"]]);
  });

  test("opens the typed query on the site when Search is right-clicked", () => {
    const { element, navigator } = setup();
    const textarea = element.querySelector<HTMLTextAreaElement>("search textarea")!;

    textarea.value = "cat dog";
    element.querySelector("button[type=submit]")!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    expect(navigator.opened).toEqual(["#search-cat%20dog"]);
  });

  test("opens the search syntax help from the suggestion list's footer", () => {
    const { element, navigator } = setup();
    const footerLink = [...element.querySelectorAll("button")].find(button => button.textContent === "Search Syntax")!;

    footerLink.click();
    expect(navigator.opened).toEqual(["https://github.com/bruh3396/favorites-search-gallery#search-syntax"]);
  });

  test("searches the tab and remembers each submitted query, newest first", () => {
    const { element, favoritesSearch, searchHistory } = setup();
    const textarea = element.querySelector<HTMLTextAreaElement>("search textarea")!;

    for (const query of ["cat", "dog"]) {
      textarea.value = query;
      textarea.form!.dispatchEvent(new Event("submit"));
    }
    expect([favoritesSearch.query.value, searchHistory.submittedQueries.value]).toEqual(["dog", ["dog", "cat"]]);
  });

  test("opens and closes the search options row from the Search Options button", () => {
    const { element } = setup();
    const row = element.querySelector<HTMLElement>("[role=group][aria-label='Search Options']")!;
    const searchOptionsButton = element.querySelector<HTMLButtonElement>("button[aria-label='Search Options']")!;
    const isRowHidden = (): boolean => row.closest("[hidden]") !== null;

    expect(isRowHidden()).toBe(false);
    searchOptionsButton.click();
    expect(isRowHidden()).toBe(true);
    searchOptionsButton.click();
    expect(isRowHidden()).toBe(false);
  });

  test("names the Search Options key in its tooltip, following rebinding", () => {
    const { element, keyBindings } = setup();
    const searchOptionsButton = element.querySelector<HTMLButtonElement>("button[aria-label='Search Options']")!;
    const bound = searchOptionsButton.title;

    keyBindings.value = { toggleSearchOptions: [] };
    expect([bound, searchOptionsButton.title]).toEqual(["Search Options (O)", "Search Options"]);
  });

  test("searches the tab from the search options row", () => {
    const { element, favoritesSearch } = setup();
    const invert = [...element.querySelectorAll("button")].find(button => button.textContent === "Invert")!;

    invert.click();
    expect(favoritesSearch.options.value.isInverted).toBe(true);
  });

  test("counts the changed search options on the Search Options button only while there are some and the row is closed", () => {
    const { element, favoritesSearch } = setup();
    const searchOptionsButton = element.querySelector<HTMLButtonElement>("button[aria-label^='Search Options']")!;
    const badge = searchOptionsButton.querySelector<HTMLElement>(`.${CountBadgeClass.root}`)!;
    const readBadge = (): [boolean, string] => [badge.hidden, badge.textContent!];

    searchOptionsButton.click();
    const unchanged = readBadge();

    favoritesSearch.invert();
    favoritesSearch.updateOptions({ sortKey: "score" });
    const changed = readBadge();

    searchOptionsButton.click();
    expect([unchanged, changed, readBadge()]).toEqual([[true, "0"], [false, "2"], [true, "0"]]);
  });

  test("leaves Blacklist out of the search options row on someone else's favorites", () => {
    const hasBlacklist = (element: HTMLElement): boolean => [...element.querySelectorAll("button")].some(button => button.textContent === "Blacklist");

    expect([hasBlacklist(setup().element), hasBlacklist(setup([], { userOwnsFavorites: false }).element)]).toEqual([true, false]);
  });

  test("shows the matched favorites grouped by tag while the tab is grouped", () => {
    const { element, favoritesTab, sizeObserver, tagCategoryGroupable } = setup([createPost({ id: "1", tags: "painter" })]);

    tagCategoryGroupable.reach();

    favoritesTab.groupedTagCategory.value = "artist";

    for (const sized of element.querySelectorAll(`.${FavoritesSearchPanelClass.body}, .${VirtualGridClass.root}`)) {
      sizeObserver.resize(sized, SHOWN_SIZE);
    }
    expect([...element.querySelectorAll(`.${TermGroupCellClass.term}`)].map(term => term.textContent)).toEqual(["painter"]);
  });

  test("counts the results, in the singular for one", () => {
    const readCountWith = (posts: Post[]): string => readCount(setup(posts).element);

    expect([readCountWith([createPost({ id: "1" })]), readCountWith(createPosts(2))]).toEqual(["1 result", "2 results"]);
  });

  test("counts the groups, then the posts, while the tab is grouped", () => {
    const posts = [createPost({ id: "1", tags: "painter" }), createPost({ id: "2", tags: "painter" }), createPost({ id: "3", tags: "sculptor" })];
    const { element, favoritesTab, tagCategoryGroupable } = setup(posts);

    tagCategoryGroupable.reach();
    favoritesTab.groupedTagCategory.value = "artist";
    expect(readCount(element)).toBe("1 artist · 3 posts");
  });

  test("groups only the favorites the search matched", () => {
    const posts = [createPost({ id: "1", tags: "painter" }), createPost({ id: "2", tags: "painter cat" })];
    const { element, favoritesTab, favoritesSearch, sizeObserver, tagCategoryGroupable } = setup(posts);

    tagCategoryGroupable.reach();
    favoritesTab.groupedTagCategory.value = "artist";
    favoritesSearch.submit("cat");

    for (const sized of element.querySelectorAll(`.${FavoritesSearchPanelClass.body}, .${VirtualGridClass.root}`)) {
      sizeObserver.resize(sized, SHOWN_SIZE);
    }
    expect([readCount(element), [...element.querySelectorAll(`.${TermGroupCellClass.count}`)].map(count => count.textContent)])
      .toEqual(["1 artist · 1 post", ["1"]]);
  });

  test("shows term group shaped placeholders while the tab is grouped before its tag categories are known", () => {
    const { element, favoritesTab, sizeObserver } = setup([createPost({ id: "1", tags: "painter" })]);

    favoritesTab.groupedTagCategory.value = "artist";

    for (const sized of element.querySelectorAll(`.${FavoritesSearchPanelClass.body}, .${VirtualGridClass.root}`)) {
      sizeObserver.resize(sized, SHOWN_SIZE);
    }
    const placeholderTiles = [...element.querySelectorAll<HTMLElement>(`.${TileClass.root}`)]
      .filter(tile => tile.closest(`.${TermGroupCellClass.root}`) === null);
    const aspectRatios = placeholderTiles.map(tile => tile.style.getPropertyValue("--fsg-Tile-aspect-ratio"));

    expect([aspectRatios.length > 0, new Set(aspectRatios)]).toEqual([true, new Set([String(TERM_GROUP_ASPECT_RATIO)])]);
  });

  test("watches its tiles within the panel's scrolling body", () => {
    const { element, scrollContainers } = setup([createPost({ id: "1" }), createPost({ id: "2" })], { layout: "flow" });
    const body = element.querySelector(`.${FavoritesSearchPanelClass.body}`);

    expect(scrollContainers).toEqual([body, body]);
  });

  test("stops watching its tiles once disposed", () => {
    const { element, dispose, watched } = setup([createPost({ id: "1" })], { layout: "flow" });
    const tiles = [...element.querySelectorAll(`.${TileClass.root}`)];
    const countWatched = (): number => tiles.filter(tile => watched.has(tile)).length;
    const before = countWatched();

    dispose();
    expect([before, countWatched()]).toEqual([1, 0]);
  });
});
