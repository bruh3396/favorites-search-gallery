import { describe, expect, onTestFinished, test, vi } from "vitest";
import { ActivityBarClass } from "@/core/ui/components/activity_bar/activity_bar";
import { AppRootClass } from "@/core/ui/app_root/app_root";
import { FavoritesAppClass } from "@/core/app/favorites/favorites_app";
import { FavoritesSearchPanelClass } from "@/core/app/favorites/search_panel/favorites_search_panel";
import { KeyBindingListItemClass } from "@/core/ui/components/key_binding_list/key_binding_list_item";
import { LegacyPostGridClass } from "@/core/ui/post_grid/legacy/legacy_post_grid";
import { LightboxButtonClass } from "@/core/features/lightbox/overlay/lightbox_button";
import { LightboxPositionClass } from "@/core/features/lightbox/navigation/lightbox_position";
import { LightboxViewportClass } from "@/core/features/lightbox/zoom/lightbox_viewport";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryClipboard } from "@/adapters/memory/ports/clipboard/memory_clipboard";
import { MemoryConfirmer } from "@/adapters/memory/ports/confirmer/memory_confirmer";
import { MemoryFileSaver } from "@/adapters/memory/ports/file_saver/memory_file_saver";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryLocalPosts } from "@/adapters/memory/ports/local_posts/memory_local_posts";
import { MemoryLocalSnippets } from "@/adapters/memory/ports/local_snippets/memory_local_snippets";
import { MemoryLocalTagCategories } from "@/adapters/memory/ports/local_tag_categories/memory_local_tag_categories";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { MemoryRemoteFavorites } from "@/adapters/memory/ports/remote_favorites/memory_remote_favorites";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemotePosts } from "@/adapters/memory/ports/remote_posts/memory_remote_posts";
import { MemoryRemoteTagDictionary } from "@/adapters/memory/ports/remote_tag_dictionary/memory_remote_tag_dictionary";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { PageSlotClass } from "@/core/ui/components/paginator/page_slot";
import { Post } from "@/core/domain/post/post";
import { SegmentedClass } from "@/core/ui/components/segmented/segmented";
import { SkeletonGridClass } from "@/core/ui/post_grid/skeleton_grid";
import { SliderClass } from "@/core/ui/components/slider/slider";
import { SnippetRowClass } from "@/core/features/snippets/snippet_row";
import { SwitchClass } from "@/core/ui/components/switch/switch";
import { THEME_DEFINITIONS } from "@/core/ui/theme/theme_definitions";
import { TabStripClass } from "@/core/ui/components/tabs/tab_strip";
import { TileClass } from "@/core/ui/post_grid/tile/tile";
import { ToastClass } from "@/core/ui/components/toast/toast";
import { VisibilityObserver } from "@/core/boundary/ports/visibility_observer/visibility_observer";
import { composeFavoritesApp } from "@/core/app/favorites/favorites_app_composer";
import { createPost } from "@/testing/post";
import { createSnippet } from "@/testing/snippet";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { readKeyBindingListItemText } from "@/testing/key_binding_list_item_text_reader";

const IDLE_VISIBILITY_OBSERVER: VisibilityObserver = { observe: () => (): void => { } };

function mount(localKeyedValues = new MemoryLocalKeyedValues(), posts: Post[] = [], {
  navigator = new MemoryNavigator(),
  fileSaver = new MemoryFileSaver(),
  clipboard = new MemoryClipboard(),
  scheduler = new MemoryScheduler(),
  hostPage = new MemoryHostPage(),
  confirmer = new MemoryConfirmer(),
  localSnippets = new MemoryLocalSnippets(),
  remoteTagDictionary = new MemoryRemoteTagDictionary(),
  visibilityObserver = IDLE_VISIBILITY_OBSERVER
} = {}): ShadowRoot {
  const container = document.createElement("div");
  const memoryClient = new MemoryClient(posts);
  const documentListenerSpy = vi.spyOn(document, "addEventListener");

  composeFavoritesApp({ userOwnsFavorites: true, userLoggedIn: true, blacklistedTags: [], favoritesOwnerId: "1", colorScheme: "dark", scriptVersion: "2" }, {
    localFavorites: new MemoryLocalFavorites(),
    localPosts: new MemoryLocalPosts(),
    localSnippets,
    localTagCategories: new MemoryLocalTagCategories(),
    remoteTagDictionary,
    remoteFavorites: new MemoryRemoteFavorites(memoryClient),
    remotePosts: new MemoryRemotePosts(memoryClient),
    remoteMedia: new MemoryRemoteMedia(),
    visibilityObserver,
    sizeObserver: new MemorySizeObserver(),
    viewport: new MemoryViewport(),
    remotePages: new MemoryRemotePages(memoryClient),
    scheduler,
    randomSource: new MemoryRandomSource(),
    storedValueStorage: localKeyedValues,
    navigator,
    fileSaver,
    clipboard,
    hostPage,
    confirmer,
    onFavoritesRestored: (): void => { }
  }).mount(container);
  const documentListeners = [...documentListenerSpy.mock.calls];

  documentListenerSpy.mockRestore();
  onTestFinished(() => {
    for (const [type, listener, options] of documentListeners) {
      document.removeEventListener(type, listener, options);
    }
  });
  return container.firstElementChild!.shadowRoot!;
}

function chooseLightboxMoreMenuItem(root: ShadowRoot, itemText: string): void {
  root.querySelector<HTMLButtonElement>(`.${LightboxButtonClass.root}[aria-label="More"]`)!.click();
  [...root.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent === itemText)!.click();
}

async function readShownId(root: ShadowRoot, clipboard: MemoryClipboard): Promise<string> {
  chooseLightboxMoreMenuItem(root, "Copy ID");
  await flushMicrotasks();
  return clipboard.text;
}

function findStandIn(): HTMLCanvasElement | null {
  return document.body.querySelector<HTMLCanvasElement>(":scope > canvas");
}

function readAspectRatios(grid: Element): string[] {
  return [...grid.querySelectorAll<HTMLElement>(`.${TileClass.root}`)].map(tile => tile.style.getPropertyValue("--fsg-Tile-aspect-ratio"));
}

function querySkeleton(root: ShadowRoot): Element {
  return root.querySelector(`.${SkeletonGridClass.root}`)!;
}

function openThemeMenu(root: ShadowRoot): void {
  root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
  [...root.querySelectorAll<HTMLElement>("[role=\"combobox\"]")].find(control => control.ariaLabelledByElements?.[0]?.textContent === "Theme")!.click();
}

function findThemeOption(root: ShadowRoot, label: string): HTMLElement {
  return [...root.querySelectorAll<HTMLElement>("[role=\"option\"]")].find(option => option.textContent === label)!;
}

function readThemeAccent(root: ShadowRoot): string {
  return root.querySelector<HTMLElement>(`.${AppRootClass.root}`)!.style.getPropertyValue("--fsg-theme-accent");
}

function clickResetSettings(root: ShadowRoot): void {
  root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
  root.querySelector<HTMLButtonElement>("button[aria-label=\"Reset Settings\"]")!.click();
}

function readKeyBindingListItem(root: ShadowRoot, label: string): string | undefined {
  return [...root.querySelectorAll(`.${KeyBindingListItemClass.root}`)].map(readKeyBindingListItemText).find(itemText => itemText.startsWith(label));
}

function clickLightboxButton(root: ShadowRoot, label: string): void {
  root.querySelector<HTMLElement>(`.${LightboxButtonClass.root}[aria-label="${label}"]`)!.click();
}

function clickSettingsSwitch(root: ShadowRoot, label: string): void {
  [...root.querySelectorAll<HTMLButtonElement>(`.${SwitchClass.root}`)]
    .find(control => control.ariaLabelledByElements?.[0]?.textContent === label)!
    .click();
}

function dispatchDrag(tab: HTMLElement, type: string, dataTransfer: DataTransfer): void {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 0 });

  Object.defineProperty(event, "dataTransfer", { value: dataTransfer });
  tab.dispatchEvent(event);
}

function pressKey(root: ShadowRoot, key: string): void {
  root.querySelector("dialog")!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
}

function tapViewport(root: ShadowRoot, modifiers: { ctrlKey?: boolean } = {}): void {
  const viewport = root.querySelector(`.${LightboxViewportClass.root}`)!;

  viewport.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, isPrimary: true, ...modifiers }));
  viewport.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, button: 0, isPrimary: true, ...modifiers }));
}

describe("composeFavoritesApp", () => {
  test("mounts the favorites screen in the app root inside the container", () => {
    const app = mount().querySelector<HTMLElement>(`.${AppRootClass.root}`)!;

    expect(app.style.colorScheme).toBe("dark");
    expect(app.querySelector("search textarea")).not.toBeNull();
  });

  test("uses the column count kept in the favorites preferences, not the post list's", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", { preferences: { favorites: { grid: { columnCount: 4 } }, postList: { grid: { columnCount: 7 } } } });
    const grid = mount(localKeyedValues).querySelector<HTMLElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root})`)!;

    expect(grid.style.getPropertyValue("--fsg-LegacyGridTiler-columnCount")).toBe("4");
  });

  test("resizes the grid's tiles as the tile size slider in the Settings tool is dragged", () => {
    const root = mount();
    const grid = root.querySelector<HTMLElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root})`)!;

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
    const slider = root.querySelector<HTMLInputElement>(`.${SliderClass.input}[aria-label="Size"]`)!;

    slider.value = "18";
    slider.dispatchEvent(new Event("input"));
    expect(grid.style.getPropertyValue("--fsg-LegacyGridTiler-columnCount")).toBe("1");
  });

  test("lays the grid out as picked in the Settings tool", () => {
    const root = mount();
    const grid = root.querySelector<HTMLElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root})`)!;

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
    root.querySelector<HTMLButtonElement>(`.${SegmentedClass.option}[aria-label="Square"]`)!.click();
    expect(grid.dataset.layout).toBe("square");
  });

  test("stores the always-shown tile heart when it is picked in the Settings tool", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const root = mount(localKeyedValues);

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
    const tilesSection = [...root.querySelectorAll<HTMLElement>("section")].find(section => section.ariaLabelledByElements?.[0]?.textContent === "Tiles")!;

    [...tilesSection.querySelectorAll<HTMLButtonElement>(`.${SegmentedClass.option}`)].find(option => option.textContent === "Always")!.click();

    expect(localKeyedValues.get("favorites-search-gallery")).toMatchObject({ preferences: { favorites: { grid: { tileHeartVisibility: "always" } } } });
  });

  test("stores infinite scroll when it is switched on in the Settings tool", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const root = mount(localKeyedValues);

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
    clickSettingsSwitch(root, "Infinite Scroll");

    expect(localKeyedValues.get("favorites-search-gallery")).toMatchObject({ preferences: { favorites: { pagination: { infiniteScroll: true } } } });
  });

  test("stores the post list on with the preferences both apps read when it is switched on in the Settings tool", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const root = mount(localKeyedValues);

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
    clickSettingsSwitch(root, "Enhanced Posts Page");

    expect(localKeyedValues.get("favorites-search-gallery")).toMatchObject({ preferences: { shared: { postListEnabled: true } } });
  });

  test("hides the native header when it is switched off in the Settings tool", () => {
    const hostPage = new MemoryHostPage(true);
    const root = mount(new MemoryLocalKeyedValues(), [], { hostPage });

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
    expect(hostPage.headerVisible).toBe(true);
    clickSettingsSwitch(root, "Site Header");
    expect(hostPage.headerVisible).toBe(false);
  });

  test("marks the app as below the native header until the header is switched off in the Settings tool", () => {
    const root = mount(new MemoryLocalKeyedValues(), [], { hostPage: new MemoryHostPage(true) });
    const app = root.querySelector(`.${FavoritesAppClass.root}`)!;
    const wasMarked = app.hasAttribute("data-native-header-visible");

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
    clickSettingsSwitch(root, "Site Header");
    expect([wasMarked, app.hasAttribute("data-native-header-visible")]).toEqual([true, false]);
  });

  test("never marks the app as below a native header on a page without one", () => {
    const app = mount().querySelector(`.${FavoritesAppClass.root}`)!;

    expect(app.hasAttribute("data-native-header-visible")).toBe(false);
  });

  test("switches the app and the site to the color scheme picked in the Settings tool", () => {
    const hostPage = new MemoryHostPage();

    hostPage.colorScheme = "dark";
    const root = mount(new MemoryLocalKeyedValues(), [], { hostPage });

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
    [...root.querySelectorAll<HTMLButtonElement>(`.${SegmentedClass.option}`)].find(option => option.getAttribute("aria-label") === "Light")!.click();
    expect([root.querySelector<HTMLElement>(`.${AppRootClass.root}`)!.style.colorScheme, hostPage.colorScheme]).toEqual(["light", "light"]);
  });

  test("applies and stores the theme picked in the Settings tool", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const root = mount(localKeyedValues);

    openThemeMenu(root);
    findThemeOption(root, "Cherry").click();
    expect(readThemeAccent(root)).toBe(`light-dark(${THEME_DEFINITIONS.cherry.lightColors.accent}, ${THEME_DEFINITIONS.cherry.darkColors.accent})`);
    expect(localKeyedValues.get("favorites-search-gallery")).toMatchObject({ preferences: { shared: { theme: "cherry" } } });
  });

  test("previews a hovered theme without storing it, and restores the picked one when the pointer leaves", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const root = mount(localKeyedValues);

    openThemeMenu(root);
    findThemeOption(root, "Forest").dispatchEvent(new PointerEvent("pointermove"));
    expect(readThemeAccent(root)).toBe(`light-dark(${THEME_DEFINITIONS.forest.lightColors.accent}, ${THEME_DEFINITIONS.forest.darkColors.accent})`);
    expect(localKeyedValues.get("favorites-search-gallery")).not.toMatchObject({ preferences: { shared: { theme: "forest" } } });
    root.querySelector("[role=\"listbox\"]")!.dispatchEvent(new PointerEvent("pointerleave"));
    expect(readThemeAccent(root)).toBe(`light-dark(${THEME_DEFINITIONS.rule34.lightColors.accent}, ${THEME_DEFINITIONS.rule34.darkColors.accent})`);
  });

  test("applies the theme picked before on mount", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", { preferences: { shared: { theme: "forest" } } });
    const app = mount(localKeyedValues).querySelector<HTMLElement>(`.${AppRootClass.root}`)!;

    expect(app.style.getPropertyValue("--fsg-theme-surface"))
      .toBe(`light-dark(${THEME_DEFINITIONS.forest.lightColors.surface}, ${THEME_DEFINITIONS.forest.darkColors.surface})`);
  });

  test("leaves the site's color scheme alone on mount", () => {
    const hostPage = new MemoryHostPage();

    mount(new MemoryLocalKeyedValues(), [], { hostPage });
    expect(hostPage.colorScheme).toBe("light");
  });

  test("hides the native header on mount when it was switched off before", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const hostPage = new MemoryHostPage(true);

    localKeyedValues.set("favorites-search-gallery", { preferences: { favorites: { nativeHeaderVisible: false } } });
    const app = mount(localKeyedValues, [], { hostPage }).querySelector(`.${FavoritesAppClass.root}`)!;

    expect([hostPage.headerVisible, app.hasAttribute("data-native-header-visible")]).toEqual([false, false]);
  });

  test("puts every preference back to its default, live and in storage, once the reset is confirmed", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", {
      preferences: { shared: { theme: "forest" }, favorites: { grid: { layout: "square" } }, postList: { grid: { columnCount: 7 } } }
    });
    const root = mount(localKeyedValues);
    const grid = root.querySelector<HTMLElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root})`)!;

    clickResetSettings(root);
    expect(readThemeAccent(root)).toBe(`light-dark(${THEME_DEFINITIONS.rule34.lightColors.accent}, ${THEME_DEFINITIONS.rule34.darkColors.accent})`);
    expect(grid.dataset.layout).toBe("column");
    expect(localKeyedValues.get("favorites-search-gallery")).toMatchObject({
      preferences: { shared: { theme: "rule34" }, favorites: { grid: { layout: "column" } }, postList: { grid: { columnCount: 4 } } }
    });
  });

  test("changes nothing when the reset is declined", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const confirmer = new MemoryConfirmer(false);

    localKeyedValues.set("favorites-search-gallery", { preferences: { shared: { theme: "forest" } } });
    clickResetSettings(mount(localKeyedValues, [], { confirmer }));
    expect(confirmer.questions).toHaveLength(1);
    expect(localKeyedValues.get("favorites-search-gallery")).toMatchObject({ preferences: { shared: { theme: "forest" } } });
  });

  test("keeps the site's color scheme, the open settings drawer and the app's state through a reset", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const hostPage = new MemoryHostPage();
    const sizes = [{ width: 4, height: 3 }];

    hostPage.colorScheme = "dark";
    localKeyedValues.set("favorites-search-gallery", { state: { favorites: { 1: { sizes } } } });
    const root = mount(localKeyedValues, [], { hostPage });

    clickResetSettings(root);
    expect(hostPage.colorScheme).toBe("dark");
    expect(root.querySelector("button[aria-label=\"Reset Settings\"]")?.closest("[hidden]")).toBe(null);
    expect(localKeyedValues.get("favorites-search-gallery")).toMatchObject({
      preferences: { favorites: { activeTool: "settings" } },
      state: { favorites: { 1: { sizes } } }
    });
  });

  test("lists the keys of each command in the Keyboard Shortcuts tool, the user's own in place of the defaults", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", { preferences: { favorites: { keyBindingOverrides: { toggleZen: ["x"] } } } });
    const root = mount(localKeyedValues);

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Keyboard Shortcuts"]`)!.click();
    expect([readKeyBindingListItem(root, "Toggle Zen"), readKeyBindingListItem(root, "Go to Next Page")]).toEqual(["Toggle ZenX", "Go to Next Page→"]);
  });

  test("puts every shortcut back to its default once the reset is confirmed, and keeps them through a settings reset", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", {
      preferences: { shared: { lightboxKeyBindingOverrides: { showNext: ["n"] } }, favorites: { keyBindingOverrides: { toggleZen: ["x"] } } }
    });
    const root = mount(localKeyedValues);

    clickResetSettings(root);
    const { preferences } = localKeyedValues.get("favorites-search-gallery") as {
      preferences: { shared: { lightboxKeyBindingOverrides: unknown }; favorites: { keyBindingOverrides: unknown } };
    };
    const keptKeyBindingOverrides = [preferences.favorites.keyBindingOverrides, preferences.shared.lightboxKeyBindingOverrides];

    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Keyboard Shortcuts"]`)!.click();
    root.querySelector<HTMLButtonElement>("button[aria-label=\"Reset Keyboard Shortcuts\"]")!.click();
    expect([keptKeyBindingOverrides, readKeyBindingListItem(root, "Toggle Zen")]).toEqual([[{ toggleZen: ["x"] }, { showNext: ["n"] }], "Toggle ZenZ"]);
  });

  test("lists the stored snippets in the Snippets tool, and searches a clicked one's query in a new active tab, recording its use", async() => {
    const localSnippets = new MemoryLocalSnippets();
    const scheduler = new MemoryScheduler(1_000);

    await localSnippets.set(createSnippet({ name: "no ai", query: "-ai_generated" }));
    const root = mount(new MemoryLocalKeyedValues(), [], { localSnippets, scheduler });

    await flushMicrotasks();
    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Snippets"]`)!.click();
    root.querySelector<HTMLButtonElement>(`.${SnippetRowClass.name}`)!.click();
    await flushMicrotasks();
    expect([
      [...root.querySelectorAll("[role=tab]")].map(tab => [tab.textContent, tab.getAttribute("aria-selected")]),
      (await localSnippets.getAll()).map(snippet => snippet.lastUsedAt)
    ]).toEqual([[["New", "false"], ["-ai_generated", "true"]], [1_000]]);
  });

  test("keeps loading favorites when the tag dictionary can't be fetched", async() => {
    const remoteTagDictionary = new MemoryRemoteTagDictionary();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => { });

    onTestFinished(() => consoleError.mockRestore());
    vi.spyOn(remoteTagDictionary, "fetch").mockRejectedValue(new Error("offline"));
    const root = mount(new MemoryLocalKeyedValues(), [createPost({ id: "1" })], { remoteTagDictionary });

    await flushMicrotasks();
    expect(root.querySelectorAll(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.root}`)).toHaveLength(1);
    expect(consoleError).toHaveBeenCalledWith(new Error("offline"));
  });

  test("records the shapes of the active tab's first results after they settle", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const scheduler = new MemoryScheduler();
    const posts = [createPost({ id: "1", width: 300, height: 200 }), createPost({ id: "2", width: 100, height: 400 })];

    mount(localKeyedValues, posts, { scheduler });
    await flushMicrotasks();
    expect(localKeyedValues.get("favorites-search-gallery")).not.toHaveProperty(["state", "favorites", "1", "sizes"]);
    scheduler.advance(499);
    expect(localKeyedValues.get("favorites-search-gallery")).not.toHaveProperty(["state", "favorites", "1", "sizes"]);
    scheduler.advance(1);
    expect(localKeyedValues.get("favorites-search-gallery")).toMatchObject({
      state: { favorites: { 1: { sizes: [{ width: 300, height: 200 }, { width: 100, height: 400 }] } } }
    });
  });

  test("keeps the first page's shapes when the active tab moves to another page", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const scheduler = new MemoryScheduler();
    const posts = [createPost({ id: "1", width: 300, height: 200 }), createPost({ id: "2", width: 100, height: 400 })];

    localKeyedValues.set("favorites-search-gallery", { preferences: { favorites: { pagination: { pageSize: 1 } } } });
    const root = mount(localKeyedValues, posts, { scheduler });

    await flushMicrotasks();
    root.querySelector<HTMLButtonElement>(`.${PageSlotClass.page}[data-page-number="2"]`)!.click();
    expect(root.querySelector(`.${PageSlotClass.page}[aria-current="page"]`)?.textContent).toBe("2");
    scheduler.advance(500);
    expect(localKeyedValues.get("favorites-search-gallery")).toMatchObject({
      state: { favorites: { 1: { sizes: [{ width: 300, height: 200 }, { width: 100, height: 400 }] } } }
    });
  });

  test("stops watching a tab's tiles once another tab is shown", async() => {
    const watched = new Set<Element>();
    const visibilityObserver: VisibilityObserver = {
      observe: element => {
        watched.add(element);
        return (): void => {
          watched.delete(element);
        };
      }
    };
    const root = mount(new MemoryLocalKeyedValues(), [createPost({ id: "1" })], { visibilityObserver });

    await flushMicrotasks();
    const firstTabTiles = [...root.querySelectorAll(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.root}`)];
    const countWatched = (): number => firstTabTiles.filter(tile => watched.has(tile)).length;
    const before = countWatched();

    root.querySelector<HTMLButtonElement>("button[aria-label='New Tab']")!.click();
    expect([before, countWatched()]).toEqual([1, 0]);
  });

  test("opens, closes, and closes all tabs from the tab strip", () => {
    const root = mount();
    const countTabs = (): number => root.querySelectorAll("[role=tab]").length;
    const click = (selector: string): void => root.querySelector<HTMLButtonElement>(selector)!.click();

    click(`.${TabStripClass.add}`);
    click(`.${TabStripClass.add}`);
    const opened = countTabs();

    click(`.${TabStripClass.close}`);
    const afterClose = countTabs();

    root.querySelector(`.${TabStripClass.tab}`)!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
    [...root.querySelectorAll<HTMLElement>("[role=menuitem]")].find(menuItem => menuItem.textContent === "Close All Tabs")!.click();
    expect([opened, afterClose, countTabs()]).toEqual([3, 2, 1]);
  });

  test("activates a clicked tab and moves a tab dropped on another", () => {
    const root = mount();
    const readSelectedTabs = (): (string | null)[] => [...root.querySelectorAll("[role=tab]")].map(tab => tab.getAttribute("aria-selected"));

    root.querySelector<HTMLButtonElement>(`.${TabStripClass.add}`)!.click();
    const [firstTab, secondTab] = [...root.querySelectorAll<HTMLElement>(`.${TabStripClass.tab}`)];
    const dataTransfer = new DataTransfer();

    firstTab.querySelector<HTMLButtonElement>("[role=tab]")!.click();
    const afterClick = readSelectedTabs();

    firstTab.getBoundingClientRect = (): DOMRect => ({ left: 0, width: 100 }) as DOMRect;
    dispatchDrag(secondTab, "dragstart", dataTransfer);
    dispatchDrag(firstTab, "drop", dataTransfer);
    expect([afterClick, readSelectedTabs()]).toEqual([["true", "false"], ["false", "true"]]);
  });

  test("hides and shows the tab strip from the Tabs toggle, keeping the shown panel", () => {
    const root = mount();
    const queryPanel = (): Element | null => root.querySelector(`.${FavoritesSearchPanelClass.root}`);
    const isStripHidden = (): boolean => root.querySelector("[role=tablist]")!.closest("[hidden]") !== null;
    const toggle = root.querySelector<HTMLButtonElement>("button[aria-label=\"Tabs\"]")!;
    const panel = queryPanel();

    toggle.click();
    const wasHidden = isStripHidden();

    toggle.click();
    expect([wasHidden, isStripHidden(), queryPanel()]).toEqual([true, false, panel]);
  });

  test("enters zen from the Zen button", () => {
    const root = mount();

    root.querySelector<HTMLButtonElement>("button[aria-label=\"Zen\"]")!.click();
    expect(root.querySelector(`.${FavoritesAppClass.root}`)!.hasAttribute("data-zen")).toBe(true);
  });

  test("toggles zen on Z in either case", () => {
    const app = mount().querySelector(`.${FavoritesAppClass.root}`)!;
    const zenStates = ["z", "Z"].map(key => {
      document.dispatchEvent(new KeyboardEvent("keydown", { key }));
      return app.hasAttribute("data-zen");
    });

    expect(zenStates).toEqual([true, false]);
  });

  test("exits zen on Escape", () => {
    const root = mount();

    root.querySelector<HTMLButtonElement>("button[aria-label=\"Zen\"]")!.click();
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    expect(root.querySelector(`.${FavoritesAppClass.root}`)!.hasAttribute("data-zen")).toBe(false);
  });

  test("draws the skeleton recorded for the favorites' owner", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", { state: { favorites: { 1: { sizes: [{ width: 4, height: 3 }] } } } });
    expect(readAspectRatios(querySkeleton(mount(localKeyedValues)))).toEqual(["4 / 3"]);
  });

  test("draws the default skeleton when only another owner's skeleton is recorded", () => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", { state: { favorites: { 2: { sizes: [{ width: 4, height: 3 }] } } } });
    const ratios = readAspectRatios(querySkeleton(mount(localKeyedValues)));

    expect(ratios).not.toHaveLength(0);
    expect(new Set(ratios)).toEqual(new Set(["1 / 1"]));
  });

  test("reveals the lightbox's last favorite before scrolling to its tile", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const previousScrollIntoView = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "scrollIntoView");
    const scrolls: Array<{ target: HTMLElement; shown: Element | null; page: string | null }> = [];

    localKeyedValues.set("favorites-search-gallery", { preferences: { favorites: { pagination: { pageSize: 1 } } } });
    const media = { kind: "image" as const, locator: "data:image/png;base64,AA==" };
    const root = mount(localKeyedValues, [createPost({ id: "1", media }), createPost({ id: "2", media })]);
    const grid = root.querySelector<HTMLElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root})`)!;

    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
      configurable: true,
      value(this: HTMLElement): void {
        scrolls.push({
          target: this,
          shown: grid.querySelector(`.${TileClass.root}`),
          page: root.querySelector(`.${PageSlotClass.page}[aria-current="page"]`)?.textContent ?? null
        });
      }
    });
    onTestFinished(() => {
      if (previousScrollIntoView === undefined) {
        Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
      } else {
        Object.defineProperty(HTMLElement.prototype, "scrollIntoView", previousScrollIntoView);
      }
    });

    await flushMicrotasks();
    const firstTile = grid.querySelector(`.${TileClass.root}`)!;

    firstTile.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!.click();
    pressKey(root, "ArrowRight");
    await flushMicrotasks();
    clickLightboxButton(root, "Close");

    expect(scrolls).toHaveLength(1);
    expect(scrolls[0].page).toBe("2");
    expect(scrolls[0].target).toBe(scrolls[0].shown);
    expect(scrolls[0].target).not.toBe(firstTile);
  });

  test("switches the grid to the lightbox favorite's page once it settles, while the lightbox stays open", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();
    const scheduler = new MemoryScheduler();

    localKeyedValues.set("favorites-search-gallery", { preferences: { favorites: { pagination: { pageSize: 1 } } } });
    const root = mount(localKeyedValues, [
      createPost({ id: "1", media: { kind: "image", locator: "images/1" } }),
      createPost({ id: "2", media: { kind: "image", locator: "images/2" } }),
      createPost({ id: "3", media: { kind: "image", locator: "images/3" } })
    ], { scheduler });
    const readPage = (): string | null | undefined => root.querySelector(`.${PageSlotClass.page}[aria-current="page"]`)?.textContent;

    await flushMicrotasks();
    root.querySelector<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!.click();
    pressKey(root, "ArrowRight");
    await flushMicrotasks();
    scheduler.advance(74);
    pressKey(root, "ArrowRight");
    await flushMicrotasks();
    scheduler.advance(74);
    expect(readPage()).toBe("1");
    scheduler.advance(1);
    expect([readPage(), root.querySelector("dialog")!.open]).toEqual(["3", true]);
  });

  test.each([
    { infiniteScroll: false, position: "1 / 2" },
    { infiniteScroll: true, position: "2 / 2" }
  ])("steps the lightbox past the last result to position $position when infinite scroll is $infiniteScroll", async({ infiniteScroll, position }) => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", { preferences: { favorites: { pagination: { pageSize: 50, infiniteScroll } } } });
    const root = mount(localKeyedValues, [
      createPost({ id: "1", media: { kind: "image", locator: "images/1" } }),
      createPost({ id: "2", media: { kind: "image", locator: "images/2" } })
    ]);

    await flushMicrotasks();
    root.querySelectorAll<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)[1].click();
    pressKey(root, "ArrowRight");
    await flushMicrotasks();
    expect(root.querySelector(`.${LightboxPositionClass.root}`)!.textContent).toBe(position);
  });

  test("morphs the lightbox's media into its favorite's tile on close", async() => {
    const scheduler = new MemoryScheduler();
    const posts = [createPost({ id: "1", media: { kind: "image", locator: "data:image/png;base64,AA==" } })];
    const root = mount(new MemoryLocalKeyedValues(), posts, { scheduler });

    vi.spyOn(HTMLCanvasElement.prototype, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 0, 100, 100));
    onTestFinished(() => {
      findStandIn()?.remove();
      vi.restoreAllMocks();
    });
    await flushMicrotasks();
    const tile = root.querySelector<HTMLElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.root}`)!;

    tile.querySelector<HTMLAnchorElement>(`.${TileClass.link}`)!.click();
    scheduler.advance(75);
    await flushMicrotasks();
    clickLightboxButton(root, "Close");
    expect([findStandIn() !== null, tile.style.visibility]).toEqual([true, "hidden"]);
  });

  test("closes plainly without a morph while the lightbox's media is still loading", async() => {
    const root = mount(new MemoryLocalKeyedValues(), [createPost({ id: "1", media: { kind: "image", locator: "images/1" } })]);

    await flushMicrotasks();
    root.querySelector<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!.click();
    clickLightboxButton(root, "Close");
    expect([findStandIn(), root.querySelector("dialog")!.open]).toEqual([null, false]);
  });

  test("leaves a tile's click to its post link once the gallery is turned off in the Settings tool", async() => {
    const root = mount(new MemoryLocalKeyedValues(), [createPost({ id: "1", media: { kind: "image", locator: "images/1" } })]);
    const click = new MouseEvent("click", { bubbles: true, cancelable: true });

    await flushMicrotasks();
    root.querySelector<HTMLButtonElement>(`.${ActivityBarClass.item}[aria-label="Settings"]`)!.click();
    [...root.querySelectorAll<HTMLButtonElement>(`.${SegmentedClass.option}`)].find(option => option.textContent === "Off")!.click();
    root.querySelector(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!.dispatchEvent(click);
    expect([click.defaultPrevented, root.querySelector("dialog")!.open]).toEqual([false, false]);
  });

  test("opens the lightbox bare in simple mode", async() => {
    const localKeyedValues = new MemoryLocalKeyedValues();

    localKeyedValues.set("favorites-search-gallery", { preferences: { favorites: { lightbox: { mode: "simple" } } } });
    const root = mount(localKeyedValues, [createPost({ id: "1", media: { kind: "image", locator: "images/1" } })]);

    await flushMicrotasks();
    root.querySelector<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!.click();
    const dialog = root.querySelector("dialog")!;

    expect([dialog.open, dialog.hasAttribute("data-simple")]).toEqual([true, true]);
  });

  test("opens a favorite's original when its tile is Ctrl-clicked", async() => {
    const navigator = new MemoryNavigator();
    const posts = [createPost({ id: "1", media: { kind: "image", locator: "https://originals/1.png" } })];
    const root = mount(new MemoryLocalKeyedValues(), posts, { navigator });

    await flushMicrotasks();
    root.querySelector(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!
      .dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true }));
    await flushMicrotasks();
    expect(navigator.opened).toEqual(["https://originals/1.png"]);
    expect(root.querySelector("dialog")!.open).toBe(false);
  });

  test("opens the lightbox favorite's original on a Ctrl tap and its post on a middle click", async() => {
    const navigator = new MemoryNavigator();
    const posts = [createPost({ id: "1", media: { kind: "image", locator: "https://originals/1.png" } })];
    const root = mount(new MemoryLocalKeyedValues(), posts, { navigator });

    await flushMicrotasks();
    root.querySelector<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!.click();
    const dialog = root.querySelector("dialog")!;

    tapViewport(root, { ctrlKey: true });
    dialog.dispatchEvent(new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }));
    await flushMicrotasks();
    expect([navigator.opened, dialog.open]).toEqual([["#post-1", "https://originals/1.png"], true]);
  });

  test("saves the lightbox favorite's original, named by its id, from the download key", async() => {
    const fileSaver = new MemoryFileSaver();
    const root = mount(new MemoryLocalKeyedValues(), [createPost({ id: "1", media: { kind: "image", locator: "images/1" } })], { fileSaver });

    await flushMicrotasks();
    root.querySelector<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!.click();
    pressKey(root, "s");
    await flushMicrotasks();
    expect(fileSaver.saved.map(saved => saved.name)).toEqual(["1"]);
  });

  test.each([
    { outcome: "succeeds", copiedText: "1", message: "Copied ID 1" },
    { outcome: "fails", copiedText: "", message: "" }
  ])("toasts a copied ID only when the copy $outcome", async({ outcome, copiedText, message }) => {
    const clipboard = new MemoryClipboard();
    const root = mount(new MemoryLocalKeyedValues(), [createPost({ id: "1", media: { kind: "image", locator: "images/1" } })], { clipboard });

    if (outcome === "fails") {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.spyOn(clipboard, "write").mockRejectedValueOnce(new Error("denied"));
    }
    await flushMicrotasks();
    root.querySelector<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!.click();
    chooseLightboxMoreMenuItem(root, "Copy ID");
    await flushMicrotasks();
    expect([clipboard.text, root.querySelector(`.${ToastClass.message}`)!.textContent]).toEqual([copiedText, message]);
  });

  test("includes a tag of the lightbox favorite in a new active tab, staying on the favorite", async() => {
    const root = mount(new MemoryLocalKeyedValues(), [
      createPost({ id: "1", tags: "solo", media: { kind: "image", locator: "images/1" } }),
      createPost({ id: "2", tags: "smile", media: { kind: "image", locator: "images/2" } })
    ]);
    const readSelectedTab = (): string | null | undefined => root.querySelector("[role=tab][aria-selected=true]")?.textContent;

    await flushMicrotasks();
    root.querySelector<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!.click();
    await flushMicrotasks();
    [...root.querySelectorAll<HTMLButtonElement>("button")].find(button => button.textContent === "solo")!.click();
    [...root.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent === "Include1")!.click();
    await flushMicrotasks();
    expect([root.querySelectorAll("[role=tab]").length, readSelectedTab()]).toEqual([2, "solo"]);
    expect(root.querySelector(`.${LightboxPositionClass.root}`)!.textContent).toBe("1 / 1");
  });

  test.each<{ landingName: string; tags: readonly string[]; tileIndex: number; landing: readonly string[] }>([
    {
      landingName: "the next favorite still matched, skipping the ones dropped with it",
      tags: ["smile", "solo", "solo", "smile"], tileIndex: 1, landing: ["4", "2 / 2"]
    },
    {
      landingName: "the nearest earlier favorite when none after it is still matched",
      tags: ["smile", "smile", "solo"], tileIndex: 2, landing: ["2", "2 / 2"]
    }
  ])("lands on $landingName after excluding a tag", async({ tags, tileIndex, landing }) => {
    const clipboard = new MemoryClipboard();
    const root = mount(new MemoryLocalKeyedValues(), tags.map((tag, index) => createPost({
      id: String(index + 1), tags: tag, media: { kind: "image", locator: `images/${index + 1}` }
    })), { clipboard });

    await flushMicrotasks();
    root.querySelectorAll<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)[tileIndex]!.click();
    await flushMicrotasks();
    [...root.querySelectorAll<HTMLButtonElement>("button")].find(button => button.textContent === "solo")!.click();
    [...root.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent === "Exclude2")!.click();
    await flushMicrotasks();
    const position = root.querySelector(`.${LightboxPositionClass.root}`)!.textContent;

    expect([await readShownId(root, clipboard), position]).toEqual(landing);
  });

  test("excludes a tag of the lightbox favorite, landing on the next one", async() => {
    const clipboard = new MemoryClipboard();
    const root = mount(new MemoryLocalKeyedValues(), [
      createPost({ id: "1", tags: "solo", media: { kind: "image", locator: "images/1" } }),
      createPost({ id: "2", tags: "smile", media: { kind: "image", locator: "images/2" } })
    ], { clipboard });
    const readSelectedTab = (): string | null | undefined => root.querySelector("[role=tab][aria-selected=true]")?.textContent;

    await flushMicrotasks();
    root.querySelector<HTMLAnchorElement>(`.${LegacyPostGridClass.root}:not(.${SkeletonGridClass.root}) .${TileClass.link}`)!.click();
    await flushMicrotasks();
    [...root.querySelectorAll<HTMLButtonElement>("button")].find(button => button.textContent === "solo")!.click();
    [...root.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent === "Exclude1")!.click();
    await flushMicrotasks();
    expect([readSelectedTab(), await readShownId(root, clipboard)]).toEqual(["-solo", "2"]);
    expect(root.querySelector(`.${LightboxPositionClass.root}`)!.textContent).toBe("1 / 1");
  });
});
