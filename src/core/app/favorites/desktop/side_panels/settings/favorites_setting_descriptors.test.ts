import { describe, expect, test } from "vitest";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { Signal } from "@/core/utils/reactive/signal";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/desktop/side_panels/settings/favorites_setting_descriptors";
import { createFocusedFavoritesGridPreferences } from "@/core/app/favorites/desktop/side_panels/settings/focused_favorites_grid_preferences";
import { createSharedPreferences } from "@/core/app/shared/storage/shared_preferences";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

interface Setup {
  favoritesSettingDescriptors: ReturnType<typeof createFavoritesSettingDescriptors>;
  favoritesPreferences: FavoritesPreferences;
}

function setup(): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { favorites: favoritesPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]);
  const sharedPreferences = createSharedPreferences(localKeyedValues, "light", new MemoryHostPage());
  const focusedFavoritesGridPreferences = createFocusedFavoritesGridPreferences({
    favoritesWorkspace: { splitViewTabActive: new Signal(false) }, favoritesPreferences
  });
  const favoritesSettingDescriptors = createFavoritesSettingDescriptors({
    favoritesPreferences,
    focusedFavoritesGridPreferences,
    sharedPreferences,
    onThemePreview: () => undefined
  });
  return { favoritesSettingDescriptors, favoritesPreferences };
}

describe("createFavoritesSettingDescriptors", () => {
  test("disables tile size while the layout is native", () => {
    const { favoritesSettingDescriptors, favoritesPreferences } = setup();
    const { disabled } = favoritesSettingDescriptors.tileSize;

    favoritesPreferences.grid.layout.set("flow");
    expect(disabled?.value).toBe(true);
    favoritesPreferences.grid.layout.set("row");
    expect(disabled?.value).toBe(false);
  });
});
