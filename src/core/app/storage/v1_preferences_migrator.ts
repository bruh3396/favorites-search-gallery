import { isBoolean, isRecord } from "@/core/utils/guard/unknown_utilities";
import { APP_STORAGE_SCHEMA } from "@/core/app/storage/app_storage_schema";
import { GRID_LAYOUT_KINDS } from "@/core/ui/post_grid/grid_layout_kind";
import { Guard } from "@/core/utils/guard/guard";
import { LocalKeyedValues } from "@/core/boundary/ports/local_keyed_values/local_keyed_values";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { THEMES } from "@/core/ui/theme/theme";
import { createAppStorage } from "@/core/app/storage/app_storage";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

const V1_PREFERENCES_KEY = "preferences";
const isTheme = createOneOfGuard(THEMES);
const isGridLayoutKind = createOneOfGuard(GRID_LAYOUT_KINDS);

export function migrateV1Preferences(localKeyedValues: LocalKeyedValues): void {
  const v1Preferences = localKeyedValues.get(V1_PREFERENCES_KEY);

  if (!isRecord(v1Preferences)) {
    return;
  }
  const { shared, favorites, postList } = createStoredTree(
    APP_STORAGE_SCHEMA.preferences,
    createAppStorage(localKeyedValues).preferences,
    ["shared", "favorites", "postList"]
  );

  setIfValid(shared.theme, v1Preferences.appTheme === "native" ? "rule34" : v1Preferences.appTheme, isTheme);
  setIfValid(shared.postListEnabled, v1Preferences.postListEnabled, isBoolean);
  setIfValid(favorites.nativeHeaderVisible, v1Preferences.favoritesHeaderEnabled, isBoolean);
  setIfValid(favorites.grid.layout, renameV1Layout(v1Preferences.favoritesLayout), isGridLayoutKind);
  setIfValid(postList.grid.layout, renameV1Layout(v1Preferences.postListLayout), isGridLayoutKind);
  localKeyedValues.remove(V1_PREFERENCES_KEY);
}

function renameV1Layout(v1Layout: unknown): unknown {
  return v1Layout === "native" ? "flow" : v1Layout;
}

function setIfValid<T>(storedValue: StoredValue<T>, v1Value: unknown, isValue: Guard<T>): void {
  if (isValue(v1Value)) {
    storedValue.set(v1Value);
  }
}
