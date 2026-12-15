import { DEFAULT_THEME, THEMES, Theme } from "@/core/ui/theme/theme";
import { KeyBindingOverrides, isKeyBindingOverrides } from "@/core/ui/key_bindings/key_binding_overrides";
import { ONE_TIME_ACTIONS, OneTimeAction } from "@/core/app/shared/storage/one_time_action";
import { LightboxCommand } from "@/core/features/lightbox/desktop/commands/lightbox_command";
import { StoredMapDefinition } from "@/core/utils/storage/stored_map_definition";
import { createListGuard } from "@/core/utils/guard/list_guard";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";
import { isString } from "@/core/utils/guard/unknown_utilities";

const NO_POST_IDS: readonly string[] = [];
const NO_ONE_TIME_ACTIONS: readonly OneTimeAction[] = [];

export const SHARED_STORAGE_SCHEMA = {
  preferences: {
    shared: {
      postListEnabled: createStoredValueDefinition(false),
      apiCredentials: createStoredValueDefinition(""),
      theme: createStoredValueDefinition<Theme>(DEFAULT_THEME, createOneOfGuard(THEMES)),
      glassEnabled: createStoredValueDefinition(false),
      lightboxKeyBindingOverrides: createStoredValueDefinition<KeyBindingOverrides<LightboxCommand>>({}, isKeyBindingOverrides)
    }
  },
  state: {
    newFavorites: new StoredMapDefinition({
      postIds: createStoredValueDefinition(NO_POST_IDS, createListGuard(isString))
    }),
    completedOneTimeActions: createStoredValueDefinition(NO_ONE_TIME_ACTIONS, createListGuard(createOneOfGuard(ONE_TIME_ACTIONS)))
  }
};
