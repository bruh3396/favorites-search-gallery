import { createListGuard } from "@/core/utils/guard/list_guard";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";
import { isString } from "@/core/utils/guard/unknown_utilities";

const NO_QUERIES: readonly string[] = [];

export const POST_LIST_STORAGE_SCHEMA = {
  state: {
    postListSearchHistory: createStoredValueDefinition(NO_QUERIES, createListGuard(isString))
  }
};
