import { describe, expect, test, vi } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { MemoryConfirmer } from "@/adapters/memory/ports/confirmer/memory_confirmer";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { composeFavoritesSettings } from "@/core/app/favorites/settings/favorites_settings_composer";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/settings/favorites_setting_descriptors";
import { createSharedPreferences } from "@/core/app/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { render } from "@/core/ui/h/h";

interface Setup {
  pane: HTMLElement;
  resetSettings: () => void;
}

function setup(confirmer = new MemoryConfirmer()): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { favorites: favoritesPreferences } = createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]);
  const sharedPreferences = createSharedPreferences(localKeyedValues, "light", new MemoryHostPage());
  const favoritesSettingDescriptors = createFavoritesSettingDescriptors({
    favoritesPreferences, sharedPreferences, scheduler: new MemoryScheduler(), onThemePreview: () => undefined
  });
  const resetSettings = vi.fn();
  const pane = render(document, () => composeFavoritesSettings({ favoritesSettingDescriptors, confirmer, resetSettings })).result;
  return { pane, resetSettings };
}

function clickResetSettings(pane: HTMLElement): void {
  pane.querySelector<HTMLButtonElement>("button[aria-label=\"Reset Settings\"]")!.click();
}

describe("composeFavoritesSettings", () => {
  test("shows the settings under the Settings title", () => {
    const { pane } = setup();

    const pageSizeInput = pane.querySelector("input[type=\"number\"][aria-label=\"Page Size\"]");

    expect([pane.querySelector("h2")?.textContent, pageSizeInput !== null]).toEqual(["Settings", true]);
  });

  test("resets the settings from its header once confirmed", () => {
    const { pane, resetSettings } = setup();

    clickResetSettings(pane);
    expect(resetSettings).toHaveBeenCalledOnce();
  });

  test("leaves the settings alone when the reset is declined", () => {
    const { pane, resetSettings } = setup(new MemoryConfirmer(false));

    clickResetSettings(pane);
    expect(resetSettings).not.toHaveBeenCalled();
  });
});
