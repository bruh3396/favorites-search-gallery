import { SharedPreferences, createSharedPreferences } from "@/core/app/storage/shared_preferences";
import { describe, expect, test } from "vitest";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { AppPreferences } from "@/core/app/storage/app_preferences";
import { MemoryHostPage } from "@/adapters/memory/ports/host_page/memory_host_page";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { createFavoritesSettingDescriptors } from "@/core/app/favorites/settings/favorites_setting_descriptors";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

interface Setup {
  favoritesSettingDescriptors: ReturnType<typeof createFavoritesSettingDescriptors>;
  favoritesPreferences: AppPreferences["favorites"];
  sharedPreferences: SharedPreferences;
}

function setup(): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { favorites: favoritesPreferences } = createStoredTree(APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]);
  const sharedPreferences = createSharedPreferences(localKeyedValues, "light", new MemoryHostPage());
  const favoritesSettingDescriptors = createFavoritesSettingDescriptors({
    favoritesPreferences,
    sharedPreferences,
    scheduler: new MemoryScheduler(),
    onThemePreview: () => undefined
  });
  return { favoritesSettingDescriptors, favoritesPreferences, sharedPreferences };
}

describe("createFavoritesSettingDescriptors", () => {
  test("disables page size while infinite scroll is on", () => {
    const { favoritesSettingDescriptors, favoritesPreferences } = setup();

    favoritesPreferences.pagination.infiniteScroll.set(true);
    expect(favoritesSettingDescriptors.pageSize.disabled?.value).toBe(true);
  });

  test("disables tile size while the layout is native", () => {
    const { favoritesSettingDescriptors, favoritesPreferences } = setup();
    const { disabled } = favoritesSettingDescriptors.tileSize;

    favoritesPreferences.grid.layout.set("native");
    expect(disabled?.value).toBe(true);
    favoritesPreferences.grid.layout.set("row");
    expect(disabled?.value).toBe(false);
  });

  test("offers glass as a switch inside the theme dropdown", () => {
    const { favoritesSettingDescriptors, sharedPreferences } = setup();
    const { theme: settingDescriptor } = favoritesSettingDescriptors;
    const glassSettingDescriptor = { kind: "switch", label: "Glass", settingPreference: sharedPreferences.glassEnabled };

    expect(settingDescriptor.kind === "choice" ? settingDescriptor.switchSettingDescriptors : undefined).toEqual([glassSettingDescriptor]);
  });
});
