import { Readable, computed } from "@/core/utils/reactive/signal";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { GridLayoutKind } from "@/core/ui/post_grid/grid_layout_kind";
import { SettingPreference } from "@/core/ui/settings/setting_preference";

export interface FocusedFavoritesGridPreferences {
  readonly layoutSettingPreference: SettingPreference<GridLayoutKind>;
  readonly columnCountSettingPreference: SettingPreference<number>;
}

export interface FocusedFavoritesGridPreferencesDependencies {
  favoritesWorkspace: Pick<FavoritesWorkspace, "splitViewTabActive">;
  favoritesPreferences: Pick<FavoritesPreferences, "grid" | "splitViewGrid">;
}

export function createFocusedFavoritesGridPreferences(dependencies: FocusedFavoritesGridPreferencesDependencies): FocusedFavoritesGridPreferences {
  const { favoritesWorkspace: { splitViewTabActive }, favoritesPreferences: { grid, splitViewGrid } } = dependencies;
  return {
    layoutSettingPreference: followFocus(splitViewTabActive, grid.layout, splitViewGrid.layout),
    columnCountSettingPreference: followFocus(splitViewTabActive, grid.columnCount, splitViewGrid.columnCount)
  };
}

function followFocus<T>(
  splitViewTabActive: Readable<boolean>,
  mainSettingPreference: SettingPreference<T>,
  splitViewSettingPreference: SettingPreference<T>
): SettingPreference<T> {
  const findFocused = (active: boolean): SettingPreference<T> => (active ? splitViewSettingPreference : mainSettingPreference);
  const focusedValue = computed(() => findFocused(splitViewTabActive.value).value);
  return {
    get value(): T {
      return focusedValue.value;
    },
    peek: () => focusedValue.peek(),
    set: value => findFocused(splitViewTabActive.peek()).set(value)
  };
}
