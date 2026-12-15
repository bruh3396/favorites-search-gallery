import { LIGHTBOX_MODES, LightboxMode } from "@/core/features/lightbox/lightbox_mode";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";
import { isInUnitInterval } from "@/core/utils/guard/unknown_utilities";

export const LIGHTBOX_PREFERENCES_SCHEMA = {
  mode: createStoredValueDefinition<LightboxMode>("full", createOneOfGuard(LIGHTBOX_MODES)),
  volume: createStoredValueDefinition(1, isInUnitInterval),
  muted: createStoredValueDefinition(false),
  details: {
    isOpen: createStoredValueDefinition(true)
  }
};
