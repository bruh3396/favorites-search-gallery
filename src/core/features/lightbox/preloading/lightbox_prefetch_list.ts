import { Readable, Signal } from "@/core/utils/reactive/signal";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { haveSameItems } from "@/core/utils/collection/array_utilities";

export interface LightboxPrefetchListConfiguration {
  readonly capacity: number;
}

export class LightboxPrefetchList<T extends MediaItem> {
  private requestedItem: T | undefined;
  readonly #items = new Signal<readonly T[]>([]);

  constructor(private readonly configuration: LightboxPrefetchListConfiguration) { }

  public get items(): Readable<readonly T[]> {
    return this.#items;
  }

  public prefetch(mediaSequence: MediaSequence<T>, item: T): void {
    this.requestedItem = item;
    mediaSequence.getNeighbors(item, this.configuration.capacity - 1)
      .then(neighbors => {
        if (this.requestedItem === item) {
          this.replace([item, ...neighbors]);
        }
      })
      .catch(console.error);
  }

  public cancel(): void {
    this.requestedItem = undefined;
    this.replace([]);
  }

  private replace(items: readonly T[]): void {
    if (!haveSameItems(this.#items.peek(), items)) {
      this.#items.value = items;
    }
  }
}
