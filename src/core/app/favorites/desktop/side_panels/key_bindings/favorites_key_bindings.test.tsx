import { describe, expect, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { EmptyStateClass } from "@/core/ui/components/desktop/empty_state/empty_state";
import { FavoritesKeyBindings } from "@/core/app/favorites/desktop/side_panels/key_bindings/favorites_key_bindings";
import { FavoritesKeyBindingsRow } from "@/core/app/favorites/desktop/side_panels/key_bindings/favorites_key_bindings_row";
import { FavoritesKeyBindingsSection } from "@/core/app/favorites/desktop/side_panels/key_bindings/favorites_key_bindings_section";
import { KeyBindingListItemClass } from "@/core/ui/components/desktop/key_binding_list/key_binding_list_item";
import { KeyBindingListNoteClass } from "@/core/ui/components/desktop/key_binding_list/key_binding_list_note";
import { Signal } from "@/core/utils/reactive/signal";
import { readKeyBindingListItemText } from "@/testing/key_binding_list_item_text_reader";

function createRow(
  label: string,
  keys: readonly string[] = [],
  partialFavoritesKeyBindingsRow: Partial<FavoritesKeyBindingsRow> = {}
): FavoritesKeyBindingsRow {
  return {
    label, keys: new Signal(keys), reversible: false, findKeyOwnerLabel: () => undefined, onKeyChange: vi.fn(), onKeyRemove: vi.fn(),
    ...partialFavoritesKeyBindingsRow
  };
}

function createSections(): FavoritesKeyBindingsSection[] {
  return [
    { title: "Search", rows: [createRow("Focus Search Bar", ["/"]), createRow("Toggle Search Options")] },
    { title: "Navigation", rows: [createRow("Go to Next Page", ["ArrowRight"]), createRow("Increase Page Size")] },
    { title: "View", rows: [createRow("Increase Tile Size"), createRow("Toggle Zen", ["z"]), createRow("Cycle Theme", ["c"], { reversible: true })] }
  ];
}

const REVERSE_NOTE = "Hold Shift to cycle backward";

function readShownNotes(panel: HTMLElement): string[] {
  return [...panel.querySelectorAll<HTMLElement>(`.${KeyBindingListNoteClass.root}`)]
    .filter(note => note.closest("[hidden]") === null)
    .map(note => note.textContent);
}

function setup(favoritesKeyBindingsSections: readonly FavoritesKeyBindingsSection[] = createSections(), resetKeyBindings = vi.fn()): HTMLElement {
  return render(document, () => <FavoritesKeyBindings sections={favoritesKeyBindingsSections} resetKeyBindings={resetKeyBindings} />).result;
}

function readShownItems(panel: HTMLElement): string[] {
  return [...panel.querySelectorAll<HTMLElement>(`.${KeyBindingListItemClass.root}`)]
    .filter(item => item.closest("[hidden]") === null)
    .map(readKeyBindingListItemText);
}

function readShownHeadings(panel: HTMLElement): string[] {
  return [...panel.querySelectorAll<HTMLElement>("h3")]
    .filter(heading => heading.closest("[hidden]") === null)
    .map(heading => heading.textContent);
}

function readShownEmptyStateMessage(panel: HTMLElement): string | null {
  const message = panel.querySelector<HTMLElement>(`.${EmptyStateClass.message}`)!;
  return message.closest("[hidden]") === null ? message.textContent : null;
}

function readTabsHidden(panel: HTMLElement): boolean {
  return panel.querySelector("[role=tablist]")!.closest("[hidden]") !== null;
}

function clickTab(panel: HTMLElement, label: string): void {
  [...panel.querySelectorAll<HTMLButtonElement>("[role=tab]")].find(tab => tab.textContent === label)!.click();
}

function searchShortcuts(panel: HTMLElement, searchText: string): void {
  const input = panel.querySelector<HTMLInputElement>("input[aria-label=\"Search Keyboard Shortcuts\"]")!;

  input.value = searchText;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("FavoritesKeyBindings", () => {
  test("shows one tab per section, starting on the first", () => {
    const panel = setup();

    expect([[...panel.querySelectorAll("[role=tab]")].map(tab => tab.textContent), readShownItems(panel)])
      .toEqual([["Search", "Navigation", "View"], ["Focus Search Bar/", "Toggle Search Options"]]);
  });

  test("shows only the picked section's rows", () => {
    const panel = setup();

    clickTab(panel, "View");
    expect(readShownItems(panel)).toEqual(["Increase Tile Size", "Toggle ZenZ", "Cycle ThemeC"]);
  });

  test("notes Shift reverses cycling only under a section with a reversible row", () => {
    const panel = setup();
    const searchNotes = readShownNotes(panel);

    clickTab(panel, "View");
    expect([searchNotes, readShownNotes(panel)]).toEqual([[], [REVERSE_NOTE]]);
  });

  test("keeps the Shift note only while a reversible row matches the search", () => {
    const panel = setup();

    searchShortcuts(panel, "theme");
    const themeNotes = readShownNotes(panel);

    searchShortcuts(panel, "zen");
    expect([themeNotes, readShownNotes(panel)]).toEqual([[REVERSE_NOTE], []]);
  });

  test("follows a row's changed keys", () => {
    const keys = new Signal<readonly string[]>([]);
    const panel = setup([{ title: "View", rows: [createRow("Toggle Zen", [], { keys })] }]);

    keys.value = ["g"];
    expect(readShownItems(panel)).toEqual(["Toggle ZenG"]);
  });

  test("asks for a reset when its reset button is clicked", () => {
    const resetKeyBindings = vi.fn();

    setup(createSections(), resetKeyBindings).querySelector<HTMLButtonElement>("button[aria-label=\"Reset Keyboard Shortcuts\"]")!.click();
    expect(resetKeyBindings).toHaveBeenCalledOnce();
  });

  test("shows matches from every section under their headings, hiding the tabs", () => {
    const panel = setup();

    searchShortcuts(panel, "size");
    expect([readShownHeadings(panel), readShownItems(panel), readTabsHidden(panel)])
      .toEqual([["Navigation", "View"], ["Increase Page Size", "Increase Tile Size"], true]);
  });

  test("matches only rows holding every searched word, in any order and any case", () => {
    const panel = setup();

    searchShortcuts(panel, "size TILE increase");
    expect(readShownItems(panel)).toEqual(["Increase Tile Size"]);
  });

  test("matches section titles and keys as shown", () => {
    const panel = setup();

    searchShortcuts(panel, "navigation →");
    expect(readShownItems(panel)).toEqual(["Go to Next Page→"]);
  });

  test("names the search text when nothing matches", () => {
    const panel = setup();
    const initialEmptyStateMessage = readShownEmptyStateMessage(panel);

    searchShortcuts(panel, " nothing ");
    expect([initialEmptyStateMessage, readShownEmptyStateMessage(panel), readShownItems(panel)])
      .toEqual([null, "No keyboard shortcuts match \"nothing\"", []]);
  });

  test("returns to the picked section without headings once the search is cleared", () => {
    const panel = setup();

    clickTab(panel, "Navigation");
    searchShortcuts(panel, "zen");
    searchShortcuts(panel, " ");
    expect([readShownHeadings(panel), readShownItems(panel), readTabsHidden(panel)])
      .toEqual([[], ["Go to Next Page→", "Increase Page Size"], false]);
  });

  test("reports a changed key to its row", () => {
    const onKeyChange = vi.fn();
    const panel = setup([{ title: "Search", rows: [createRow("Toggle Search Options", ["c", "x"], { onKeyChange })] }]);

    document.body.append(panel);
    panel.querySelector<HTMLButtonElement>("button[aria-label=\"Change X\"]")!.click();
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "q", bubbles: true, cancelable: true }));
    panel.remove();
    expect(onKeyChange).toHaveBeenCalledWith(1, "q");
  });

  test("reports a removed key to its row", () => {
    const onKeyRemove = vi.fn();
    const panel = setup([{ title: "Search", rows: [createRow("Toggle Search Options", ["c", "x"], { onKeyRemove })] }]);

    document.body.append(panel);
    panel.querySelector<HTMLButtonElement>("button[aria-label=\"Change X\"]")!.click();
    [...panel.querySelectorAll("button")].find(button => button.textContent === "Remove")!.click();
    panel.remove();
    expect(onKeyRemove).toHaveBeenCalledWith(1);
  });
});
