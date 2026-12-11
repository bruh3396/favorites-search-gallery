import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { fillPreviewAspectRatio } from "@/core/boundary/ports/remote_media/preview_aspect_ratio_filler";

export interface PostListServiceConfiguration {
  readonly initialPostListPage: PostListPage;
}

export interface PostListServiceDependencies {
  remotePostList: Pick<RemotePostList, "pageSize" | "fetchPage">;
  remoteMedia: Pick<RemoteMedia, "probePreviewAspectRatio">;
}

type PageRecord =
  | { readonly status: "loading" | "retrying" }
  | { readonly status: "loaded"; readonly postListPage: PostListPage; readonly last: boolean };

export interface PostListService {
  readonly pages: Readable<ReadonlyMap<number, PageRecord>>;
  readonly lastIndex: Readable<number | null>;
  load(): Promise<void>;
  readPosts(index: number): readonly Post[] | undefined;
  isPastEnd(index: number): boolean;
  request(index: number): Promise<void>;
}

export function createPostListService(configuration: PostListServiceConfiguration, dependencies: PostListServiceDependencies): PostListService {
  const { initialPostListPage } = configuration;
  const { remotePostList, remoteMedia } = dependencies;
  const fillPosts = (posts: readonly Post[]): Promise<Post[]> => Promise.all(posts.map(post => fillPreviewAspectRatio(post, remoteMedia)));
  const { pageSize } = remotePostList;
  const isLast = (postListPage: PostListPage): boolean => postListPage.posts.length < pageSize;
  const pages = new Signal<ReadonlyMap<number, PageRecord>>(new Map([[initialPostListPage.index, { status: "loading" }]]));
  const lastIndex = computed(() => {
    if (isLast(initialPostListPage)) {
      return initialPostListPage.index;
    }

    for (const [index, pageRecord] of pages.value) {
      if (pageRecord.status === "loaded" && pageRecord.last) {
        return index;
      }
    }
    return null;
  });
  const requests = new Map<number, Promise<void>>();
  const setPageRecord = (index: number, pageRecord: PageRecord): void => {
    pages.value = new Map(pages.peek()).set(index, pageRecord);
  };
  const readPostIds = (): Set<string> => new Set([
    ...initialPostListPage.posts.map(post => post.id),
    ...[...pages.peek().values()].flatMap(pageRecord => (pageRecord.status === "loaded" ? pageRecord.postListPage.posts.map(post => post.id) : []))
  ]);
  const isPastEnd = (index: number): boolean => {
    const knownLastIndex = lastIndex.peek();
    return index < 0 || (knownLastIndex !== null && index > knownLastIndex);
  };

  const store = async(fetchedPostListPage: PostListPage): Promise<void> => {
    const filledPosts = await fillPosts(fetchedPostListPage.posts);
    const postIds = readPostIds();

    setPageRecord(fetchedPostListPage.index, {
      status: "loaded",
      postListPage: { index: fetchedPostListPage.index, posts: filledPosts.filter(post => !postIds.has(post.id)) },
      last: isLast(fetchedPostListPage)
    });
  };
  return {
    pages,
    lastIndex,
    load: async(): Promise<void> => {
      const filledPosts = await fillPosts(initialPostListPage.posts);

      setPageRecord(initialPostListPage.index, {
        status: "loaded",
        postListPage: { index: initialPostListPage.index, posts: filledPosts },
        last: isLast(initialPostListPage)
      });
    },
    readPosts: (index): readonly Post[] | undefined => {
      const pageRecord = pages.value.get(index);
      return pageRecord?.status === "loaded" ? pageRecord.postListPage.posts : undefined;
    },
    isPastEnd,
    request: (index): Promise<void> => {
      const existingRequest = requests.get(index);

      if (existingRequest !== undefined) {
        return existingRequest;
      }

      if (isPastEnd(index) || pages.peek().has(index)) {
        return Promise.resolve();
      }
      setPageRecord(index, { status: "loading" });
      const startedRequest = remotePostList.fetchPage(index, () => setPageRecord(index, { status: "retrying" }))
        .then(store)
        .catch(console.error);

      requests.set(index, startedRequest);
      return startedRequest;
    }
  };
}
