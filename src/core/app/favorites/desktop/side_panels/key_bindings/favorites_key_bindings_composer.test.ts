import { FAVORITES_COMMAND_DEFINITIONS, FavoritesCommand } from "@/core/app/favorites/desktop/commands/favorites_command";
import { LIGHTBOX_COMMAND_DEFINITIONS, LightboxCommand } from "@/core/features/lightbox/desktop/commands/lightbox_command";
import { Signal, computed } from "@/core/utils/reactive/signal";
import { describe, expect, test } from "vitest";
import { KeyBindingListItemClass } from "@/core/ui/components/desktop/key_binding_list/key_binding_list_item";
import { KeyBindingOverrides } from "@/core/ui/key_bindings/key_binding_overrides";
import { MemoryConfirmer } from "@/adapters/memory/ports/confirmer/memory_confirmer";
import { composeFavoritesKeyBindings } from "@/core/app/favorites/desktop/side_panels/key_bindings/favorites_key_bindings_composer";
import { createKeyBindings } from "@/testing/key_bindings";
import { readKeyBindingListItemText } from "@/testing/key_binding_list_item_text_reader";
import { render } from "@/core/ui/h/h";

interface Setup {
  panel: HTMLElement;
  confirmer: MemoryConfirmer;
}

function setup(
  initialKeyBindingOverrides: KeyBindingOverrides<FavoritesCommand>,
  initialLightboxKeyBindingOverrides: KeyBindingOverrides<LightboxCommand> = {}
): Setup {
  const keyBindingOverrides = new Signal(initialKeyBindingOverrides);
  const lightboxKeyBindingOverrides = new Signal(initialLightboxKeyBindingOverrides);
  const confirmer = new MemoryConfirmer();
  const favoritesCommands = Object.keys(FAVORITES_COMMAND_DEFINITIONS) as FavoritesCommand[];
  const lightboxCommands = Object.keys(LIGHTBOX_COMMAND_DEFINITIONS) as LightboxCommand[];
  const panel = render(document, () => composeFavoritesKeyBindings({
    keyBindings: computed(() => createKeyBindings(favoritesCommands, keyBindingOverrides.value)),
    keyBindingOverrides: {
      peek: () => keyBindingOverrides.peek(),
      set: (value): void => {
        keyBindingOverrides.value = value;
      }
    },
    lightboxKeyBindings: computed(() => createKeyBindings(lightboxCommands, lightboxKeyBindingOverrides.value)),
    lightboxKeyBindingOverrides: {
      peek: () => lightboxKeyBindingOverrides.peek(),
      set: (value): void => {
        lightboxKeyBindingOverrides.value = value;
      }
    },
    confirmer
  })).result;
  return { panel, confirmer };
}

function clickTab(panel: HTMLElement, label: string): void {
  [...panel.querySelectorAll<HTMLButtonElement>("[role=tab]")].find(tab => tab.textContent === label)!.click();
}

function clickResetShortcuts(panel: HTMLElement): void {
  panel.querySelector<HTMLButtonElement>("button[aria-label=\"Reset Keyboard Shortcuts\"]")!.click();
}

function readShownItems(panel: HTMLElement): string[] {
  return [...panel.querySelectorAll<HTMLElement>(`.${KeyBindingListItemClass.root}`)]
    .filter(item => item.closest("[hidden]") === null)
    .map(readKeyBindingListItemText);
}

function searchShortcuts(panel: HTMLElement, searchText: string): void {
  const input = panel.querySelector<HTMLInputElement>("input[aria-label=\"Search Keyboard Shortcuts\"]")!;

  input.value = searchText;
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

describe("composeFavoritesKeyBindings", () => {
  test("lists the favorites sections, then the gallery's", () => {
    const { panel } = setup({});

    expect([...panel.querySelectorAll("[role=tab]")].map(tab => tab.textContent)).toEqual(["Search", "Navigation", "View", "Gallery"]);
  });

  test("shows the gallery's commands with their keys under Gallery", () => {
    const { panel } = setup({}, { showNext: ["ArrowRight", "d"] });

    clickTab(panel, "Gallery");
    expect(readShownItems(panel).slice(0, 2)).toEqual(["Go to Next→D", "Go to Previous"]);
  });

  test("matches the gallery's commands by their labels", () => {
    const { panel } = setup({});

    searchShortcuts(panel, "zoom");
    expect(readShownItems(panel)).toEqual(["Toggle Zoom"]);
  });

  test("checks a gallery key only against the gallery's commands", () => {
    const { panel } = setup({ toggleZen: ["x"] }, { showNext: ["n"], toggleZoom: ["z"] });

    document.body.append(panel);
    clickTab(panel, "Gallery");
    panel.querySelector<HTMLButtonElement>("button[aria-label=\"Change N\"]")!.click();
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true, cancelable: true }));
    const conflictText = readShownItems(panel)[0];

    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "x", bubbles: true, cancelable: true }));
    panel.remove();
    expect([conflictText, readShownItems(panel)[0]]).toEqual(["Go to NextZZ is used by Toggle ZoomOverwriteCancel", "Go to NextX"]);
  });

  test("clears every override, the gallery's too, once the reset is confirmed", () => {
    const { panel, confirmer } = setup({ focusSearch: ["/"] }, { showNext: ["n"] });

    clickResetShortcuts(panel);
    const firstItem = readShownItems(panel)[0];

    clickTab(panel, "Gallery");
    expect([confirmer.questions.length, firstItem, readShownItems(panel)[0]]).toEqual([1, "Focus Search Bar", "Go to Next"]);
  });

  test("saves a gallery key pressed in place of a clicked one, taking it from the gallery command that had it", () => {
    const { panel } = setup({}, { showNext: ["n"], toggleZoom: ["z"] });

    document.body.append(panel);
    clickTab(panel, "Gallery");
    panel.querySelector<HTMLButtonElement>("button[aria-label=\"Change N\"]")!.click();
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "z", bubbles: true, cancelable: true }));
    [...panel.querySelectorAll("button")].find(button => button.textContent === "Overwrite")!.click();
    panel.remove();
    expect(readShownItems(panel).filter(item => (/^(?:Go to Next|Toggle Zoom)/u).test(item))).toEqual(["Go to NextZ", "Toggle Zoom"]);
  });

  test("saves a removed gallery key", () => {
    const { panel } = setup({}, { showNext: ["n", "d"] });

    document.body.append(panel);
    clickTab(panel, "Gallery");
    panel.querySelector<HTMLButtonElement>("button[aria-label=\"Change N\"]")!.click();
    [...panel.querySelectorAll("button")].find(button => button.textContent === "Remove")!.click();
    panel.remove();
    expect(readShownItems(panel)[0]).toBe("Go to NextD");
  });

  test("keeps the overrides when the reset is declined", () => {
    const { panel, confirmer } = setup({ focusSearch: ["/"] });

    confirmer.answer = false;
    clickResetShortcuts(panel);
    expect(readShownItems(panel)[0]).toBe("Focus Search Bar/");
  });

  test("saves a key pressed in place of a clicked one", () => {
    const { panel } = setup({ focusSearch: ["/"], toggleSearchOptions: ["c"] });

    document.body.append(panel);
    panel.querySelector<HTMLButtonElement>("button[aria-label=\"Change /\"]")!.click();
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "F", bubbles: true, cancelable: true }));
    expect(readShownItems(panel)[0]).toBe("Focus Search BarF");
    panel.remove();
  });

  test("names the command that has a pressed key, and moves the key to the clicked one on Overwrite", () => {
    const { panel } = setup({ focusSearch: ["/"], toggleSearchOptions: ["c"] });

    document.body.append(panel);
    panel.querySelector<HTMLButtonElement>("button[aria-label=\"Change /\"]")!.click();
    document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key: "c", bubbles: true, cancelable: true }));
    const conflictText = readShownItems(panel)[0];

    [...panel.querySelectorAll("button")].find(button => button.textContent === "Overwrite")!.click();
    panel.remove();
    expect([conflictText, ...readShownItems(panel).slice(0, 2)])
      .toEqual(["Focus Search BarCC is used by Toggle Search OptionsOverwriteCancel", "Focus Search BarC", "Toggle Search Options"]);
  });

  test("saves a removed key", () => {
    const { panel } = setup({ focusSearch: ["/", "s"] });

    document.body.append(panel);
    panel.querySelector<HTMLButtonElement>("button[aria-label=\"Change /\"]")!.click();
    [...panel.querySelectorAll("button")].find(button => button.textContent === "Remove")!.click();
    expect(readShownItems(panel)[0]).toBe("Focus Search BarS");
    panel.remove();
  });
});
