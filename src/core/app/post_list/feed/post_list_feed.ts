import { Readable, Signal, computed, effect, untracked } from "@/core/utils/reactive/signal";
import { Post } from "@/core/domain/post/post";
import { PostListService } from "@/core/features/post_list/post_list_service";
import { Scheduler } from "@/core/utils/time/scheduler";
import { VirtualGridHandle } from "@/core/ui/virtual_grid/virtual_grid_handle";

export interface PostListFeedConfiguration {
  readonly initialPageIndex: number;
  readonly extendDistance: number;
}

export interface PostListFeedDependencies {
  postListService: Pick<PostListService, "readPosts" | "isPastEnd" | "request" | "lastIndex">;
  virtualGridHandle: Pick<VirtualGridHandle, "screensToStart" | "screensToEnd" | "firstIndexBelowTop" | "isScrolledToEnd">;
  scheduler: Pick<Scheduler, "requestFrame">;
}

export class PostListFeed {
  public readonly posts: Readable<readonly Post[]>;
  public readonly pageIndexAtTop: Readable<number>;
  public readonly originIndex: Readable<number>;
  public readonly hasPagesBefore: Readable<boolean>;
  public readonly reachedEnd: Readable<boolean>;
  readonly #originPageIndex: Signal<number>;
  readonly #firstLoadedPageIndex: Signal<number>;
  readonly #lastLoadedPageIndex: Signal<number>;

  constructor(private readonly configuration: PostListFeedConfiguration, private readonly dependencies: PostListFeedDependencies) {
    const { postListService, virtualGridHandle } = dependencies;

    this.#originPageIndex = new Signal(configuration.initialPageIndex);
    this.#firstLoadedPageIndex = new Signal(configuration.initialPageIndex);
    this.#lastLoadedPageIndex = new Signal(configuration.initialPageIndex);
    this.posts = computed(() => {
      const posts: Post[] = [];

      for (let pageIndex = this.#firstLoadedPageIndex.value; pageIndex <= this.#lastLoadedPageIndex.value; pageIndex += 1) {
        posts.push(...postListService.readPosts(pageIndex) ?? []);
      }
      return posts;
    });
    this.originIndex = computed(() => {
      let postCount = 0;

      for (let pageIndex = this.#firstLoadedPageIndex.value; pageIndex < this.#originPageIndex.value; pageIndex += 1) {
        postCount += this.readLoadedPosts(pageIndex).length;
      }
      return postCount;
    });
    this.pageIndexAtTop = computed(() => {
      const lastLoadedPageIndex = this.#lastLoadedPageIndex.value;

      if (virtualGridHandle.isScrolledToEnd.value) {
        return lastLoadedPageIndex;
      }
      const firstIndexBelowTop = virtualGridHandle.firstIndexBelowTop.value;
      let postCount = 0;

      for (let pageIndex = this.#firstLoadedPageIndex.value; pageIndex < lastLoadedPageIndex; pageIndex += 1) {
        postCount += this.readLoadedPosts(pageIndex).length;

        if (firstIndexBelowTop <= postCount) {
          return pageIndex;
        }
      }
      return lastLoadedPageIndex;
    });
    this.hasPagesBefore = computed(() => this.#firstLoadedPageIndex.value > 0);
    this.reachedEnd = computed(() => {
      const lastIndex = postListService.lastIndex.value;
      return lastIndex !== null && this.#lastLoadedPageIndex.value >= lastIndex;
    });
  }

  public get firstLoadedPageIndex(): Readable<number> {
    return this.#firstLoadedPageIndex;
  }

  public get lastLoadedPageIndex(): Readable<number> {
    return this.#lastLoadedPageIndex;
  }

  public load(): () => void {
    let cancelFrame: (() => void) | undefined;
    const { virtualGridHandle, scheduler } = this.dependencies;
    const { extendDistance } = this.configuration;
    const stop = effect(() => {
      const isNearStart = virtualGridHandle.screensToStart.value < extendDistance;
      const isNearEnd = virtualGridHandle.screensToEnd.value < extendDistance;

      if ((isNearStart || isNearEnd) && cancelFrame === undefined) {
        cancelFrame = scheduler.requestFrame(() => {
          cancelFrame = undefined;

          if (virtualGridHandle.screensToStart.peek() < extendDistance) {
            this.extendStart().catch(console.error);
          }

          if (virtualGridHandle.screensToEnd.peek() < extendDistance) {
            this.extendEnd().catch(console.error);
          }
        });
      }
    });
    return () => {
      stop();
      cancelFrame?.();
    };
  }

  public goTo(pageIndex: number): void {
    this.#originPageIndex.value = pageIndex;
    this.#firstLoadedPageIndex.value = pageIndex;
    this.#lastLoadedPageIndex.value = pageIndex;
  }

  public async extendStart(): Promise<void> {
    const { postListService } = this.dependencies;
    const currentFirstLoadedPageIndex = this.#firstLoadedPageIndex.peek();
    const previousPageIndex = currentFirstLoadedPageIndex - 1;

    if (previousPageIndex < 0 || !this.isPageLoaded(currentFirstLoadedPageIndex)) {
      return;
    }
    await postListService.request(previousPageIndex);

    if (this.#firstLoadedPageIndex.peek() !== currentFirstLoadedPageIndex || !this.isPageLoaded(previousPageIndex)) {
      return;
    }
    this.#firstLoadedPageIndex.value = previousPageIndex;

    if (previousPageIndex > 0) {
      postListService.request(previousPageIndex - 1).catch(console.error);
    }
  }

  public async extendEnd(): Promise<void> {
    const { postListService } = this.dependencies;
    const currentLastLoadedPageIndex = this.#lastLoadedPageIndex.peek();
    const nextPageIndex = currentLastLoadedPageIndex + 1;

    if (!this.isPageLoaded(currentLastLoadedPageIndex) || postListService.isPastEnd(nextPageIndex)) {
      return;
    }
    await postListService.request(nextPageIndex);

    if (this.#lastLoadedPageIndex.peek() !== currentLastLoadedPageIndex || !this.isPageLoaded(nextPageIndex)) {
      return;
    }
    this.#lastLoadedPageIndex.value = nextPageIndex;
    postListService.request(nextPageIndex + 1).catch(console.error);
  }

  private readLoadedPosts(pageIndex: number): readonly Post[] {
    return this.dependencies.postListService.readPosts(pageIndex)!;
  }

  private isPageLoaded(pageIndex: number): boolean {
    return untracked(() => this.dependencies.postListService.readPosts(pageIndex)) !== undefined;
  }
}
