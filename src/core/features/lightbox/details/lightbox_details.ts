import { Child } from "@/core/ui/h/h";
import { MediaItem } from "@/core/domain/media/media_item";
import { Readable } from "@/core/utils/reactive/signal";
import { StoredValue } from "@/core/utils/storage/stored_value";

export interface LightboxDetails<T extends MediaItem> {
  readonly isOpen: StoredValue<boolean>;
  createChild(currentItem: Readable<T | undefined>): Child;
}
