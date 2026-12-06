import { MediaItem } from "@/core/domain/media/media_item";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import { Readable } from "@/core/utils/reactive/signal";
import { getWrappedItemsAround } from "@/core/utils/collection/array_utilities";

export class ListSequence<T extends MediaItem> implements MediaSequence<T> {
  constructor(private readonly list: Readable<readonly T[]>) { }

  public getNext(item: T): Promise<T | undefined> {
    return Promise.resolve(this.getNeighbor(item, 1));
  }

  public getPrevious(item: T): Promise<T | undefined> {
    return Promise.resolve(this.getNeighbor(item, -1));
  }

  public getNeighbors(item: T, count: number): Promise<readonly T[]> {
    const items = this.list.peek();
    return Promise.resolve(getWrappedItemsAround(items, items.indexOf(item), count + 1).slice(1));
  }

  public positionOf(item: T): MediaSequencePosition | undefined {
    const items = this.list.value;
    const index = items.indexOf(item);
    return index === -1 ? undefined : { index, total: items.length };
  }

  private getNeighbor(item: T, offset: number): T | undefined {
    const items = this.list.peek();
    const index = items.indexOf(item);
    return index === -1 ? undefined : items[(index + offset + items.length) % items.length];
  }
}
