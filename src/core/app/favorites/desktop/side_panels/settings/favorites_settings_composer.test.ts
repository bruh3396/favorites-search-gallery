import { describe, expect, test, vi } from "vitest";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { MemoryConfirmer } from "@/adapters/memory/ports/confirmer/memory_confirmer";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { Signal } from "@/core/utils/reactive/signal";
import { composeFavoritesSettings } from "@/core/app/favorites/desktop/side_panels/settings/favorites_settings_composer";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/desktop/side_panels/settings/favorites_setting_descriptors";
import { createFocusedFavoritesGridPreferences } from "@/core/app/favorites/desktop/side_panels/settings/focused_favorites_grid_preferences";
import { createSharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { render } from "@/core/ui/h/h";

interface Setup {
  panel: HTMLElement;
  resetSettings: () => void;
  splitViewTabActive: Signal<boolean>;
}

function setup(confirmer = new MemoryConfirmer()): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { favorites: favoritesPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]);
  const sharedPreferences = createSharedPreferences(localKeyedValues, "light", new MemoryHostPage());
  const splitViewTabActive = new Signal(false);
  const focusedFavoritesGridPreferences = createFocusedFavoritesGridPreferences({ favoritesWorkspace: { splitViewTabActive }, favoritesPreferences });
  const favoritesSettingDescriptors = createFavoritesSettingDescriptors({
    favoritesPreferences, focusedFavoritesGridPreferences, sharedPreferences, onThemePreview: () => undefined
  });
  const resetSettings = vi.fn();
  const panel = render(document, () => composeFavoritesSettings({ favoritesSettingDescriptors, splitViewTabActive, confirmer, resetSettings })).result;
  return { panel, resetSettings, splitViewTabActive };
}

function clickResetSettings(panel: HTMLElement): void {
  panel.querySelector<HTMLButtonElement>("button[aria-label=\"Reset Settings\"]")!.click();
}

describe("composeFavoritesSettings", () => {
  test("shows the settings under the Settings title", () => {
    const { panel } = setup();

    expect([panel.querySelector("h2")?.textContent, panel.textContent.includes("Glass")]).toEqual(["Settings", true]);
  });

  test("names the tiles section after the focused pane", () => {
    const { panel, splitViewTabActive } = setup();
    const readTilesTitle = (): string | undefined => [...panel.querySelectorAll("h3")].find(heading => heading.textContent.startsWith("Tiles"))?.textContent;
    const tilesTitles = [readTilesTitle()];

    splitViewTabActive.value = true;
    tilesTitles.push(readTilesTitle());
    expect(tilesTitles).toEqual(["Tiles", "Tiles · Split View"]);
  });

  test("resets the settings from its header once confirmed", () => {
    const { panel, resetSettings } = setup();

    clickResetSettings(panel);
    expect(resetSettings).toHaveBeenCalledOnce();
  });

  test("leaves the settings alone when the reset is declined", () => {
    const { panel, resetSettings } = setup(new MemoryConfirmer(false));

    clickResetSettings(panel);
    expect(resetSettings).not.toHaveBeenCalled();
  });
});
