import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";

export interface PostListServiceConfiguration {
  readonly initialPostListPage: PostListPage;
}

export interface PostListServiceDependencies {
  remotePostList: Pick<RemotePostList, "pageSize" | "fetchPage">;
}

type PageRecord =
  | { readonly status: "loading" | "retrying" }
  | { readonly status: "loaded"; readonly postListPage: PostListPage; readonly last: boolean };

export interface PostListService {
  readonly pages: Readable<ReadonlyMap<number, PageRecord>>;
  readonly shownIndex: Readable<number>;
  readonly lastIndex: Readable<number | null>;
  readPosts(index: number): readonly Post[] | undefined;
  load(): void;
  showPage(index: number): void;
}

export function createPostListService(configuration: PostListServiceConfiguration, dependencies: PostListServiceDependencies): PostListService {
  const { initialPostListPage } = configuration;
  const { remotePostList } = dependencies;
  const { pageSize } = remotePostList;
  const initialPageRecord: PageRecord = { status: "loaded", postListPage: initialPostListPage, last: initialPostListPage.posts.length < pageSize };
  const pages = new Signal<ReadonlyMap<number, PageRecord>>(new Map([[initialPostListPage.index, initialPageRecord]]));
  const shownIndex = new Signal(initialPostListPage.index);
  const lastIndex = computed(() => {
    for (const [index, pageRecord] of pages.value) {
      if (pageRecord.status === "loaded" && pageRecord.last) {
        return index;
      }
    }
    return null;
  });
  const setPageRecord = (index: number, pageRecord: PageRecord): void => {
    pages.value = new Map(pages.peek()).set(index, pageRecord);
  };
  const readPostIds = (): Set<string> => new Set([...pages.peek().values()]
    .flatMap(pageRecord => (pageRecord.status === "loaded" ? pageRecord.postListPage.posts.map(post => post.id) : [])));
  const isPastEnd = (index: number): boolean => {
    const knownLastIndex = lastIndex.peek();
    return index < 0 || (knownLastIndex !== null && index > knownLastIndex);
  };
  const isLoaded = (index: number): boolean => pages.peek().get(index)?.status === "loaded";
  const isReachable = (index: number): boolean => [index - 1, index, index + 1].some(isLoaded);

  let requestedIndex = initialPostListPage.index;

  const store = (fetchedPostListPage: PostListPage): void => {
    const postIds = readPostIds();

    setPageRecord(fetchedPostListPage.index, {
      status: "loaded",
      postListPage: { index: fetchedPostListPage.index, posts: fetchedPostListPage.posts.filter(post => !postIds.has(post.id)) },
      last: fetchedPostListPage.posts.length < pageSize
    });

    if (fetchedPostListPage.index === requestedIndex) {
      show(fetchedPostListPage.index);
    }
  };
  const request = (index: number): void => {
    if (isPastEnd(index) || pages.peek().has(index)) {
      return;
    }
    setPageRecord(index, { status: "loading" });
    remotePostList.fetchPage(index, () => setPageRecord(index, { status: "retrying" }))
      .then(store)
      .catch(console.error);
  };
  const preloadAround = (index: number): void => {
    request(index + 1);
    request(index - 1);
  };
  const show = (index: number): void => {
    shownIndex.value = index;
    preloadAround(index);
  };
  return {
    pages,
    shownIndex,
    lastIndex,
    readPosts: (index): readonly Post[] | undefined => {
      const pageRecord = pages.value.get(index);
      return pageRecord?.status === "loaded" ? pageRecord.postListPage.posts : undefined;
    },
    load: (): void => preloadAround(initialPostListPage.index),
    showPage: (index): void => {
      if (isPastEnd(index) || !isReachable(index)) {
        return;
      }
      requestedIndex = index;

      if (isLoaded(index)) {
        show(index);
      } else {
        request(index);
      }
    }
  };
}
