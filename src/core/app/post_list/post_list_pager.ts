import { Readable, Signal, untracked } from "@/core/utils/reactive/signal";
import { PostListService } from "@/core/features/post_list/post_list_service";

export interface PostListPagerConfiguration {
  readonly initialPageIndex: number;
}

export interface PostListPagerDependencies {
  postListService: Pick<PostListService, "readPosts" | "isPastEnd" | "request">;
}

export class PostListPager {
  readonly #shownIndex: Signal<number>;
  readonly #requestedIndex: Signal<number>;

  constructor(configuration: PostListPagerConfiguration, private readonly dependencies: PostListPagerDependencies) {
    this.#shownIndex = new Signal(configuration.initialPageIndex);
    this.#requestedIndex = new Signal(configuration.initialPageIndex);
  }

  public get shownIndex(): Readable<number> {
    return this.#shownIndex;
  }

  public get requestedIndex(): Readable<number> {
    return this.#requestedIndex;
  }

  public load(): void {
    this.preloadAround(this.#shownIndex.peek());
  }

  public async goTo(index: number): Promise<void> {
    if (this.dependencies.postListService.isPastEnd(index) || ![index - 1, index, index + 1].some(neighborIndex => this.isLoaded(neighborIndex))) {
      return;
    }
    this.#requestedIndex.value = index;
    await this.dependencies.postListService.request(index);

    if (this.#requestedIndex.peek() === index && this.isLoaded(index)) {
      this.show(index);
    }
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

  private isLoaded(index: number): boolean {
    return untracked(() => this.dependencies.postListService.readPosts(index)) !== undefined;
  }
}
