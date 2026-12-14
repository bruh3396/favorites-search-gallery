import { APP_STORAGE_SCHEMA } from "@/core/app/shared/storage/app_storage_schema";
import { AppPreferences } from "@/core/app/shared/storage/app_preferences";
import { AppState } from "@/core/app/shared/storage/app_state";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { createAppStorage } from "@/core/app/shared/storage/app_storage";
import { createStoredTree } from "@/core/utils/storage/stored_tree";

export function buildAppStoredValues(storedValueStorage: StoredValueStorage): { preferences: AppPreferences; state: AppState } {
  const appStorage = createAppStorage(storedValueStorage);
  return {
    preferences: createStoredTree(
      APP_STORAGE_SCHEMA.preferences,
      appStorage.preferences,
      Object.keys(APP_STORAGE_SCHEMA.preferences) as (keyof AppPreferences)[]
    ),
    state: createStoredTree(APP_STORAGE_SCHEMA.state, appStorage.state, Object.keys(APP_STORAGE_SCHEMA.state) as (keyof AppState)[])
  };
}
