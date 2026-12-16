import { Readable, Signal, computed, untracked } from "@/core/utils/reactive/signal";
import { PostListService } from "@/core/features/post_list/post_list_service";

export interface PostListPagerConfiguration {
  readonly initialPageIndex: number;
}

export interface PostListPagerDependencies {
  postListService: Pick<PostListService, "lastIndex" | "readPosts" | "request">;
}

export class PostListPager {
  public readonly awaitedIndex: Readable<number | null>;
  public readonly canGoToNext: Readable<boolean>;
  public readonly canGoToPrevious: Readable<boolean>;
  public readonly nextPending: Readable<boolean>;
  public readonly previousPending: Readable<boolean>;
  readonly #shownIndex: Signal<number>;
  readonly #requestedIndex: Signal<number>;

  constructor(configuration: PostListPagerConfiguration, private readonly dependencies: PostListPagerDependencies) {
    this.#shownIndex = new Signal(configuration.initialPageIndex);
    this.#requestedIndex = new Signal(configuration.initialPageIndex);
    this.awaitedIndex = computed(() => {
      const requestedIndex = this.#requestedIndex.value;
      return requestedIndex === this.#shownIndex.value || this.isLoaded(requestedIndex) ? null : requestedIndex;
    });
    this.canGoToNext = computed(() => this.canStep(1));
    this.canGoToPrevious = computed(() => this.canStep(-1));
    this.nextPending = computed(() => (this.awaitedIndex.value ?? -Infinity) > this.#shownIndex.value);
    this.previousPending = computed(() => (this.awaitedIndex.value ?? Infinity) < this.#shownIndex.value);
  }

  public get shownIndex(): Readable<number> {
    return this.#shownIndex;
  }

  public get requestedIndex(): Readable<number> {
    return this.#requestedIndex;
  }

  public findNearbyPageIndex(postId: string): number | undefined {
    const shownIndex = this.#shownIndex.value;
    return [shownIndex, shownIndex - 1, shownIndex + 1].find(index => this.dependencies.postListService.readPosts(index)?.some(post => post.id === postId));
  }

  public load(): void {
    this.preloadAround(this.#shownIndex.peek());
  }

  public async goTo(index: number): Promise<void> {
    if (!untracked(() => this.isReachable(index))) {
      return;
    }
    this.#requestedIndex.value = index;
    await this.dependencies.postListService.request(index);

    if (this.#requestedIndex.peek() === index && untracked(() => this.isLoaded(index))) {
      this.show(index);
    }
  }

  public reflect(index: number): void {
    this.#requestedIndex.value = index;
    this.#shownIndex.value = index;
  }

  public goToNext(): Promise<void> {
    return this.step(1, this.canGoToNext);
  }

  public goToPrevious(): Promise<void> {
    return this.step(-1, this.canGoToPrevious);
  }

  private step(offset: number, canStep: Readable<boolean>): Promise<void> {
    return canStep.peek() ? this.goTo(this.#requestedIndex.peek() + offset) : Promise.resolve();
  }

  private canStep(offset: number): boolean {
    return this.awaitedIndex.value === null && this.isReachable(this.#requestedIndex.value + offset);
  }

  private show(index: number): void {
    this.#shownIndex.value = index;
    this.preloadAround(index);
  }

  private preloadAround(index: number): void {
    const { postListService } = this.dependencies;

    postListService.request(index + 1).catch(console.error);
    postListService.request(index - 1).catch(console.error);
  }

  private isReachable(index: number): boolean {
    const lastIndex = this.dependencies.postListService.lastIndex.value;
    return index >= 0 && (lastIndex === null || index <= lastIndex) && [index - 1, index, index + 1].some(neighborIndex => this.isLoaded(neighborIndex));
  }

  private isLoaded(index: number): boolean {
    return this.dependencies.postListService.readPosts(index) !== undefined;
  }
}
