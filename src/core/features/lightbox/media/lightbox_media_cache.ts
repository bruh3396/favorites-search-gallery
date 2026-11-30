import { Readable, Signal } from "@/core/utils/reactive/signal";
import { Media } from "@/core/domain/media/media";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaKind } from "@/core/domain/media/media_kind";
import { sum } from "@/core/utils/number/number_utilities";

export interface LightboxMediaCacheConfiguration {
  readonly kind: MediaKind;
  readonly capacity?: number;
  readonly costLimit?: number;
}

export interface LightboxMediaCacheDependencies<V> {
  load: (media: Media, signal: AbortSignal) => Promise<V>;
  release?: (value: V) => void;
  measureCost?: (value: V) => number;
}

interface Entry<V> {
  readonly controller: AbortController;
  readonly settled: Promise<void>;
  readonly value?: V;
}

export class LightboxMediaCache<V> {
  private readonly entries = new Map<string, Entry<V>>();
  private pinned: ReadonlySet<string> = new Set();
  readonly #loaded = new Signal<ReadonlyMap<string, V>>(new Map());

  constructor(private readonly configuration: LightboxMediaCacheConfiguration, private readonly dependencies: LightboxMediaCacheDependencies<V>) { }

  public get loaded(): Readable<ReadonlyMap<string, V>> {
    return this.#loaded;
  }

  public pin(mediaItems: readonly MediaItem[]): void {
    const pinnedMediaItems = mediaItems.filter(mediaItem => mediaItem.media.kind === this.configuration.kind).slice(0, this.configuration.capacity);
    const [firstMediaItem, ...remainingMediaItems] = pinnedMediaItems;

    this.pinned = new Set(pinnedMediaItems.map(mediaItem => mediaItem.id));
    this.abortUnpinnedLoads();

    if (firstMediaItem === undefined) {
      return;
    }
    this.touch(firstMediaItem.id);
    const firstSettled = this.load(firstMediaItem);

    remainingMediaItems.forEach(mediaItem => this.load(mediaItem, firstSettled));
  }

  public dispose(): void {
    const values = [...this.#loaded.peek().values()];

    this.entries.forEach(({ controller, value }) => {
      if (value === undefined) {
        controller.abort();
      }
    });
    this.pinned = new Set();
    this.entries.clear();
    this.publish();
    values.forEach(value => this.dependencies.release?.(value));
  }

  private abortUnpinnedLoads(): void {
    for (const [id, entry] of this.entries) {
      if (entry.value === undefined && !this.pinned.has(id)) {
        entry.controller.abort();
        this.entries.delete(id);
      }
    }
  }

  private touch(id: string): void {
    const entry = this.entries.get(id);

    if (entry !== undefined) {
      this.entries.delete(id);
      this.entries.set(id, entry);
    }
  }

  private load(mediaItem: MediaItem, startAfter = Promise.resolve()): Promise<void> {
    const existingEntry = this.entries.get(mediaItem.id);

    if (existingEntry !== undefined) {
      return existingEntry.settled;
    }
    const { capacity = Infinity } = this.configuration;

    this.evictOldestUnpinned(() => this.entries.size >= capacity);
    const controller = new AbortController();
    const settled = startAfter.then(() => this.run(mediaItem, controller));

    this.entries.set(mediaItem.id, { controller, settled });
    return settled;
  }

  private evictOldestUnpinned(isOverLimit: () => boolean): void {
    for (const [id, { value }] of this.entries) {
      if (!isOverLimit()) {
        return;
      }

      if (value !== undefined && !this.pinned.has(id)) {
        this.entries.delete(id);
        this.publish();
        this.dependencies.release?.(value);
      }
    }
  }

  private async run(mediaItem: MediaItem, controller: AbortController): Promise<void> {
    if (controller.signal.aborted) {
      return;
    }

    try {
      const value = await this.dependencies.load(mediaItem.media, controller.signal);
      const entry = this.entries.get(mediaItem.id);

      if (controller.signal.aborted || entry === undefined) {
        this.dependencies.release?.(value);
        return;
      }
      const { costLimit = Infinity } = this.configuration;

      this.entries.set(mediaItem.id, { ...entry, value });
      this.publish();
      this.evictOldestUnpinned(() => this.totalCost() > costLimit);
    } catch (error) {
      if (!controller.signal.aborted) {
        this.entries.delete(mediaItem.id);
        console.error(error);
      }
    }
  }

  private totalCost(): number {
    const { measureCost } = this.dependencies;
    return measureCost === undefined ? 0 : sum([...this.#loaded.peek().values()].map(measureCost));
  }

  private publish(): void {
    const loaded = new Map<string, V>();

    for (const [id, { value }] of this.entries) {
      if (value !== undefined) {
        loaded.set(id, value);
      }
    }
    this.#loaded.value = loaded;
  }
}
