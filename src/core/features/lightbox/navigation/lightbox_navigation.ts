import { DebouncedTask, createDebouncedTask } from "@/core/utils/async/debounced_task";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { Emitter } from "@/core/utils/reactive/emitter";
import { LightboxNeighbors } from "@/core/features/lightbox/navigation/lightbox_neighbors";
import { MediaItem } from "@/core/domain/media/media_item";
import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import { Occurrence } from "@/core/utils/reactive/occurrence";
import { Scheduler } from "@/core/utils/time/scheduler";

export interface LightboxNavigationConfiguration {
  readonly settleDelay: number;
}

interface State<T extends MediaItem> {
  readonly current: T;
  readonly mediaSequence: MediaSequence<T>;
}

export class LightboxNavigation<T extends MediaItem> {
  private readonly state = new Signal<State<T> | undefined>(undefined);
  private readonly settledEmitter = new Emitter<T>();
  private readonly closedEmitter = new Emitter<T>();
  private readonly settle: DebouncedTask<[T]>;
  readonly #isOpen = computed(() => this.state.value !== undefined);
  readonly #currentItem = computed(() => this.state.value?.current);
  readonly #sequence = computed(() => this.state.value?.mediaSequence);
  readonly #position = computed(() => {
    const state = this.state.value;
    return state?.mediaSequence.positionOf(state.current);
  });
  readonly #neighbors = new Signal<LightboxNeighbors<T>>({});

  constructor(configuration: LightboxNavigationConfiguration, scheduler: Pick<Scheduler, "schedule">) {
    this.settle = createDebouncedTask({ delay: configuration.settleDelay, leading: false }, scheduler, (item: T) => this.settledEmitter.emit(item));
  }

  public get isOpen(): Readable<boolean> {
    return this.#isOpen;
  }

  public get currentItem(): Readable<T | undefined> {
    return this.#currentItem;
  }

  public get sequence(): Readable<MediaSequence<T> | undefined> {
    return this.#sequence;
  }

  public get position(): Readable<MediaSequencePosition | undefined> {
    return this.#position;
  }

  public get neighbors(): Readable<LightboxNeighbors<T>> {
    return this.#neighbors;
  }

  public get settled(): Occurrence<T> {
    return this.settledEmitter;
  }

  public get closed(): Occurrence<T> {
    return this.closedEmitter;
  }

  public open(mediaSequence: MediaSequence<T>, item: T): void {
    this.show({ current: item, mediaSequence });
  }

  public close(): void {
    const state = this.state.peek();

    if (state === undefined) {
      return;
    }
    this.state.value = undefined;
    this.#neighbors.value = {};
    this.settle.cancel();
    this.closedEmitter.emit(state.current);
  }

  public dispose(): void {
    this.settle.cancel();
    this.state.value = undefined;
    this.#neighbors.value = {};
  }

  public goToNext(): Promise<void> {
    return this.goToNeighbor((mediaSequence, item) => mediaSequence.getNext(item));
  }

  public goToPrevious(): Promise<void> {
    return this.goToNeighbor((mediaSequence, item) => mediaSequence.getPrevious(item));
  }

  private async goToNeighbor(find: (mediaSequence: MediaSequence<T>, item: T) => Promise<T | undefined>): Promise<void> {
    const currentState = this.state.peek();

    if (currentState === undefined) {
      return;
    }
    const neighbor = await find(currentState.mediaSequence, currentState.current);

    if (neighbor !== undefined && this.state.peek() === currentState) {
      this.show({ ...currentState, current: neighbor });
    }
  }

  private show(state: State<T>): void {
    this.state.value = state;
    this.#neighbors.value = {};
    this.settle(state.current);
    Promise.all([state.mediaSequence.getPrevious(state.current), state.mediaSequence.getNext(state.current)]).then(([previous, next]) => {
      if (this.state.peek() === state) {
        this.#neighbors.value = {
          previous: previous === state.current ? undefined : previous,
          next: next === state.current ? undefined : next
        };
      }
    }, console.error);
  }
}
