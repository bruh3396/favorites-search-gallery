import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/features/favorites/workspace/favorites_workspace_snapshot";
import { describe, expect, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { FavoritesBlacklist } from "@/core/features/favorites/search/favorites_blacklist";
import { FavoritesSearchIndex } from "@/core/features/favorites/search/favorites_search_index";
import { FavoritesSession } from "@/core/features/favorites/session/favorites_session";
import { FavoritesWorkspace } from "@/core/features/favorites/workspace/favorites_workspace";
import { KeyedStoredValue } from "@/core/utils/storage/keyed_stored_value";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { Signal } from "@/core/utils/reactive/signal";
import { StringInterner } from "@/core/utils/string/string_interner";
import { TabStripClass } from "@/core/ui/components/tabs/tab_strip";
import { composeFavoritesTabStrip } from "@/core/app/favorites/tab_strip/favorites_tab_strip_composer";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { render } from "@/core/ui/h/h";

interface Setup {
  tabStrip: HTMLElement;
  favoritesWorkspace: FavoritesWorkspace;
  loadStatus: Signal<string>;
}

function setup(): Setup {
  const favoritesPaginationPreferences = createStoredTree(APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["favorites"]).favorites.pagination;
  const favoritesSearchIndex = new FavoritesSearchIndex(new StringInterner());
  const favoritesWorkspace = new FavoritesWorkspace({
    favoritesWorkspaceSnapshot: new KeyedStoredValue(
      { key: "workspace", defaultValue: DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT },
      { storedValueStorage: new MemoryLocalKeyedValues(), codec: FAVORITES_WORKSPACE_SNAPSHOT_CODEC }
    ),
    createSession: (favoritesSearchOptions): FavoritesSession => new FavoritesSession({ favoritesSearchOptions }, {
      favoritesSearchIndex,
      favoritesBlacklist: new FavoritesBlacklist({ blacklistedTags: [], force: false }),
      favoritesPaginationPreferences,
      randomSource: new MemoryRandomSource()
    }),
    randomSource: new MemoryRandomSource()
  });
  const loadStatus = new Signal("Loading");
  const tabStrip = render(document, () => composeFavoritesTabStrip({ favoritesWorkspace, favoritesService: { loadStatus } })).result;

  document.body.replaceChildren(tabStrip);
  return { tabStrip, favoritesWorkspace, loadStatus };
}

function readSelectedTabs(tabStrip: HTMLElement): (string | null)[] {
  return [...tabStrip.querySelectorAll("[role=tab]")].map(tab => tab.getAttribute("aria-selected"));
}

describe("composeFavoritesTabStrip", () => {
  test("adds a tab and activates it", () => {
    const { tabStrip } = setup();

    tabStrip.querySelector<HTMLButtonElement>(`.${TabStripClass.add}`)!.click();
    expect(readSelectedTabs(tabStrip)).toEqual(["false", "true"]);
  });

  test("activates a clicked tab", () => {
    const { tabStrip, favoritesWorkspace } = setup();

    favoritesWorkspace.searchInNewTab("solo");
    tabStrip.querySelector<HTMLElement>("[role=tab]")!.click();
    expect(readSelectedTabs(tabStrip)).toEqual(["true", "false"]);
  });

  test("duplicates a tab from its menu", () => {
    const { tabStrip, favoritesWorkspace } = setup();

    favoritesWorkspace.searchInNewTab("solo");
    tabStrip.querySelectorAll("[role=tab]")[1]!.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, composed: true }));
    [...tabStrip.querySelectorAll<HTMLElement>("[role=menuitem]")].find(menuItem => menuItem.textContent === "Duplicate")!.click();
    expect(favoritesWorkspace.tabManager.tabs.peek().map(tab => tab.value.session.query.peek())).toEqual(["", "solo", "solo"]);
  });

  test("closes a tab", () => {
    const { tabStrip, favoritesWorkspace } = setup();

    favoritesWorkspace.searchInNewTab("solo");
    tabStrip.querySelector<HTMLButtonElement>(`.${TabStripClass.close}`)!.click();
    expect(favoritesWorkspace.tabManager.tabs.peek()).toHaveLength(1);
  });

  test("shows the load status beside the tabs", () => {
    const { tabStrip, loadStatus } = setup();

    loadStatus.value = "Loaded 12";
    expect(tabStrip.textContent).toContain("Loaded 12");
  });
});
