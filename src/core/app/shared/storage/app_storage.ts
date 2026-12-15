import { StoredValueStorage } from "@/core/utils/storage/stored_value_storage";
import { createBranchStoredValueStorage } from "@/core/utils/storage/branch_stored_value_storage";
import { isRecord } from "@/core/utils/guard/unknown_utilities";

const APP_STORAGE_KEY = "favorites-search-gallery";

export interface AppStorage {
  readonly preferences: StoredValueStorage;
  readonly state: StoredValueStorage;
  retainPreferences(preferencesSchema: object): void;
}

export function createAppStorage(storedValueStorage: StoredValueStorage): AppStorage {
  const branchStoredValueStorage = createBranchStoredValueStorage(APP_STORAGE_KEY, storedValueStorage);
  return {
    preferences: createBranchStoredValueStorage("preferences", branchStoredValueStorage),
    state: createBranchStoredValueStorage("state", branchStoredValueStorage),
    retainPreferences: (preferencesSchema): void => {
      const storedPreferences = branchStoredValueStorage.get("preferences");

      if (isRecord(storedPreferences)) {
        const retainedEntries = Object.entries(storedPreferences).filter(([branch]) => Object.hasOwn(preferencesSchema, branch));

        branchStoredValueStorage.set("preferences", Object.fromEntries(retainedEntries));
      }
    }
  };
}
