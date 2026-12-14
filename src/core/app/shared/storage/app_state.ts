import { APP_STORAGE_SCHEMA } from "@/core/app/shared/storage/app_storage_schema";
import { StoredTree } from "@/core/utils/storage/stored_tree";

export type AppState = StoredTree<typeof APP_STORAGE_SCHEMA.state>;
