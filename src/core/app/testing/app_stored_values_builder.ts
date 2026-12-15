import { StoredTree, createStoredTree } from "@/core/utils/storage/stored_tree";
import { APP_STORAGE_SCHEMA } from "@/core/app/app_storage_schema";
import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { createAppStorage } from "@/core/app/shared/storage/app_storage";

type AppStoredValues = StoredTree<typeof APP_STORAGE_SCHEMA>;

export function buildAppStoredValues(storedValueStorage: StoredValueStorage): AppStoredValues {
  const appStorage = createAppStorage(storedValueStorage);
  const { preferences, state } = APP_STORAGE_SCHEMA;
  return {
    preferences: createStoredTree(preferences, appStorage.preferences, Object.keys(preferences) as (keyof typeof preferences)[]),
    state: createStoredTree(state, appStorage.state, Object.keys(state) as (keyof typeof state)[])
  };
}
