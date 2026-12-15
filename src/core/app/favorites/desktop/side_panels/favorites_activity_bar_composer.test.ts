import { FavoritesActivityBarDependencies, composeFavoritesActivityBar } from "@/core/app/favorites/desktop/side_panels/favorites_activity_bar_composer";
import { Mock, describe, expect, test, vi } from "vitest";
import { CountBadgeClass } from "@/core/ui/components/desktop/count_badge/count_badge";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { FavoritesTab } from "@/core/app/favorites/workspace/favorites_tab";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryNavigator } from "@/adapters/memory/ports/navigator/memory_navigator";
import { Signal } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { Tab } from "@/core/ui/components/shared/tabs/tab";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { render } from "@/core/ui/h/h";

interface Setup {
  element: HTMLElement;
  nativeHeaderVisible: StoredValue<boolean>;
  favoritesTabStripVisible: StoredValue<boolean>;
  tabs: Signal<readonly Tab<unknown>[]>;
  keyBindings: Signal<FavoritesActivityBarDependencies["keyBindings"]["value"]>;
  navigator: MemoryNavigator;
  enterZen: Mock<() => void>;
  openWelcome: Mock<() => void>;
  closeAllTabs: Mock<() => void>;
  openBlankTab: Mock<() => void>;
  splitViewFavoritesTab: Signal<FavoritesTab | null>;
  bulkDownloadProgress: Signal<number | null>;
}

function createTabs(tabCount: number): Tab<unknown>[] {
  return Array.from({ length: tabCount }, (_, index) => ({ id: `tab-${index}`, value: null, closable: true }));
}

function readAccessibleName(menuItem: HTMLElement): string {
  const clone = menuItem.cloneNode(true) as HTMLElement;

  clone.querySelectorAll("[aria-hidden='true']").forEach(hiddenElement => hiddenElement.remove());
  return clone.textContent!.trim();
}

function findTabsMenuItem(element: HTMLElement, label: string): HTMLElement {
  document.body.replaceChildren(element);
  findButton(element, "Tabs").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
  const menuItems = [...document.querySelectorAll<HTMLElement>("[role^='menuitem']")];
  return menuItems.find(menuItem => readAccessibleName(menuItem) === label)!;
}

function readShortcut(menuItem: HTMLElement): string | undefined {
  return menuItem.querySelector("[aria-hidden='true']")?.textContent ?? undefined;
}

function setup(): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { favorites: favoritesPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]);
  const { favoritesTabStripVisible } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.state, localKeyedValues, ["favoritesTabStripVisible"]);

  favoritesPreferences.nativeHeaderVisible.set(true);
  favoritesTabStripVisible.set(true);
  const tabs = new Signal<readonly Tab<unknown>[]>(createTabs(1));
  const keyBindings: Setup["keyBindings"] = new Signal({
    toggleHeader: ["h"], toggleTabs: ["t"], toggleSplitViewTab: [], toggleZen: ["z"], openNewTab: ["n"], toggleSettings: [","],
    toggleSnippets: [], toggleQueryExpansion: [], toggleBulkDownload: [], toggleKeyboardShortcuts: ["?"]
  });
  const enterZen = vi.fn<() => void>();
  const openWelcome = vi.fn<() => void>();
  const closeAllTabs = vi.fn<() => void>();
  const openBlankTab = vi.fn<() => void>();
  const navigator = new MemoryNavigator();
  const bulkDownloadProgress = new Signal<number | null>(null);
  const splitViewFavoritesTab = new Signal<FavoritesTab | null>(null);
  const toggleSplitViewTab = (): void => {
    splitViewFavoritesTab.value = splitViewFavoritesTab.peek() === null ? ({} as FavoritesTab) : null;
  };
  const { result: element } = render(document, () => composeFavoritesActivityBar({ scriptVersion: "2.0.0" }, {
    favoritesPreferences, favoritesTabStripVisible, keyBindings, navigator, enterZen, openWelcome,
    favoritesWorkspace: { tabManager: { tabs }, closeAllTabs, openBlankTab, splitViewFavoritesTab, toggleSplitViewTab },
    renderViewBySidePanel: {
      settings: () => document.createElement("section"),
      keyBindings: () => document.createElement("section"),
      snippets: () => document.createElement("section"),
      queryExpansion: () => document.createElement("section"),
      bulkDownload: () => document.createElement("section")
    },
    progressBySidePanel: { bulkDownload: bulkDownloadProgress }
  }));
  return {
    element, nativeHeaderVisible: favoritesPreferences.nativeHeaderVisible, favoritesTabStripVisible, tabs, keyBindings, navigator,
    enterZen, openWelcome, closeAllTabs, openBlankTab, splitViewFavoritesTab, bulkDownloadProgress
  };
}

function findButton(element: HTMLElement, label: string): HTMLButtonElement {
  return element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
}

describe("composeFavoritesActivityBar", () => {
  test("toggles the site header from Site Header, pressed while it shows", () => {
    const { element, nativeHeaderVisible } = setup();
    const button = findButton(element, "Site Header");
    const states = [[nativeHeaderVisible.value, button.getAttribute("aria-pressed")]];

    button.click();
    states.push([nativeHeaderVisible.value, button.getAttribute("aria-pressed")]);
    expect(states).toEqual([[true, "true"], [false, "false"]]);
  });

  test("names the bound key in the Site Header tooltip", () => {
    expect(findButton(setup().element, "Site Header").title).toBe("Site Header (H)");
  });

  test("toggles the tab strip from Tabs", () => {
    const { element, favoritesTabStripVisible } = setup();
    const wasVisible = favoritesTabStripVisible.value;

    findButton(element, "Tabs").click();
    expect([wasVisible, favoritesTabStripVisible.value]).toEqual([true, false]);
  });

  test("toggles split view from Split View, pressed while it is open", () => {
    const { element } = setup();
    const button = findButton(element, "Split View");
    const pressedStates = [button.getAttribute("aria-pressed")];

    button.click();
    pressedStates.push(button.getAttribute("aria-pressed"));
    button.click();
    pressedStates.push(button.getAttribute("aria-pressed"));
    expect(pressedStates).toEqual(["false", "true", "false"]);
  });

  test("counts the open tabs on Tabs only while the strip hides more than one", () => {
    const { element, favoritesTabStripVisible, tabs } = setup();
    const badge = findButton(element, "Tabs").querySelector<HTMLElement>(`.${CountBadgeClass.root}`)!;
    const readBadge = (): [boolean, string] => [badge.hidden, badge.textContent!];

    tabs.value = createTabs(3);
    const shown = readBadge();

    favoritesTabStripVisible.set(false);
    const hidden = readBadge();

    tabs.value = createTabs(1);
    expect([shown, hidden, readBadge()]).toEqual([[true, "0"], [false, "3"], [true, "0"]]);
  });

  test("opens a new tab from the Tabs menu", () => {
    const { element, openBlankTab } = setup();

    findTabsMenuItem(element, "Open New Tab").click();
    expect(openBlankTab).toHaveBeenCalledOnce();
  });

  test("names the bound keys in the Tabs menu", () => {
    const { element } = setup();
    const readShortcuts = (): (string | undefined)[] => ["Open New Tab", "Close All Tabs", "Tabs"]
      .map(label => readShortcut(findTabsMenuItem(element, label)));

    expect(readShortcuts()).toEqual(["N", undefined, "T"]);
  });

  test("toggles the tab strip from the Tabs menu, checking Tabs while it shows", () => {
    const { element, favoritesTabStripVisible } = setup();
    const wasChecked = findTabsMenuItem(element, "Tabs").getAttribute("aria-checked");

    findTabsMenuItem(element, "Tabs").click();
    const wasVisible = favoritesTabStripVisible.value;
    const isChecked = findTabsMenuItem(element, "Tabs").getAttribute("aria-checked");

    findTabsMenuItem(element, "Tabs").click();
    expect([wasChecked, wasVisible, isChecked, favoritesTabStripVisible.value]).toEqual(["true", false, "false", true]);
  });

  test("leaves the tab strip hidden when choosing from the Tabs menu", () => {
    const { element, favoritesTabStripVisible } = setup();

    favoritesTabStripVisible.set(false);
    findTabsMenuItem(element, "Open New Tab").click();
    expect(favoritesTabStripVisible.value).toBe(false);
  });

  test("closes all tabs from the Tabs menu", () => {
    const { element, closeAllTabs } = setup();

    findTabsMenuItem(element, "Close All Tabs").click();
    expect(closeAllTabs).toHaveBeenCalledOnce();
  });

  test("enters zen from Zen", () => {
    const { element, enterZen } = setup();

    findButton(element, "Zen").click();
    expect(enterZen).toHaveBeenCalledOnce();
  });

  test("lists the help links under the app mark, opening the chosen one", () => {
    const { element, navigator } = setup();

    document.body.replaceChildren(element);
    findButton(element, "Favorites Search Gallery 2.0.0").click();
    const menuItems = [...document.querySelectorAll<HTMLElement>("[role='menuitem']")];

    menuItems[3].click();
    expect([menuItems.map(menuItem => menuItem.textContent), navigator.opened])
      .toEqual([
        ["Welcome", "Search Syntax", "Changelog", "Report a Bug"],
        ["https://github.com/bruh3396/favorites-search-gallery/issues"]
      ]);
  });

  test("opens the welcome from the app mark", () => {
    const { element, openWelcome } = setup();

    document.body.replaceChildren(element);
    findButton(element, "Favorites Search Gallery 2.0.0").click();
    document.querySelector<HTMLElement>("[role='menuitem']")!.click();
    expect(openWelcome).toHaveBeenCalledOnce();
  });

  test("names the bound keys in the Tabs and Zen tooltips, following rebinding", () => {
    const { element, keyBindings } = setup();
    const readTitles = (): string[] => [findButton(element, "Tabs").title, findButton(element, "Zen").title];
    const bound = readTitles();

    keyBindings.value = { ...keyBindings.peek(), toggleTabs: ["b"], toggleZen: [] };
    expect([bound, readTitles()]).toEqual([["Tabs (T)", "Zen (Z)"], ["Tabs (B)", "Zen"]]);
  });

  test("rings only the side panel given progress", () => {
    const { element, bulkDownloadProgress } = setup();

    bulkDownloadProgress.value = 0.25;
    expect(["Settings", "Download"].map(label => findButton(element, label).dataset.progress)).toEqual([undefined, "0.25"]);
  });

  test("names the bound keys in the side panel tooltips, following rebinding", () => {
    const { element, keyBindings } = setup();
    const readTitles = (): string[] => ["Settings", "Snippets", "Keyboard Shortcuts"].map(label => findButton(element, label).title);
    const bound = readTitles();

    keyBindings.value = { ...keyBindings.peek(), toggleSettings: [], toggleSnippets: ["s"] };
    expect([bound, readTitles()]).toEqual([
      ["Settings (,)", "Snippets", "Keyboard Shortcuts (?)"],
      ["Settings", "Snippets (S)", "Keyboard Shortcuts (?)"]
    ]);
  });
});
