import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { RemoteMedia } from "@/core/boundary/ports/remote_media/remote_media";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { fillPreviewAspectRatio } from "@/core/boundary/ports/remote_media/preview_aspect_ratio_filler";

export interface PostListServiceConfiguration {
  readonly initialPageIndex: number;
  readonly initialPostListPage: PostListPage;
  readonly searchQuery: string;
}

export interface PostListServiceDependencies {
  remotePostList: RemotePostList;
  remoteMedia: Pick<RemoteMedia, "probePreviewAspectRatio">;
}

type PageRecord =
  | { readonly status: "loading" | "retrying" }
  | { readonly status: "loaded"; readonly postListPage: PostListPage };

export interface PostListService {
  readonly pages: Readable<ReadonlyMap<number, PageRecord>>;
  readonly lastIndex: Readable<number | null>;
  load(): Promise<void>;
  readPosts(index: number): readonly Post[] | undefined;
  isPastEnd(index: number): boolean;
  request(index: number): Promise<void>;
}

export function createPostListService(configuration: PostListServiceConfiguration, dependencies: PostListServiceDependencies): PostListService {
  const { initialPageIndex, initialPostListPage, searchQuery } = configuration;
  const { remotePostList, remoteMedia } = dependencies;
  const fillPosts = (posts: readonly Post[]): Promise<Post[]> => Promise.all(posts.map(post => fillPreviewAspectRatio(post, remoteMedia)));
  const pages = new Signal<ReadonlyMap<number, PageRecord>>(new Map([[initialPageIndex, { status: "loading" }]]));
  const lastIndex = computed(() => {
    if (initialPostListPage.isLast) {
      return initialPageIndex;
    }

    for (const [index, pageRecord] of pages.value) {
      if (pageRecord.status === "loaded" && pageRecord.postListPage.isLast) {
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

  const store = async(index: number, fetchedPostListPage: PostListPage): Promise<void> => {
    const filledPosts = await fillPosts(fetchedPostListPage.posts);
    const postIds = readPostIds();

    setPageRecord(index, {
      status: "loaded",
      postListPage: { posts: filledPosts.filter(post => !postIds.has(post.id)), isLast: fetchedPostListPage.isLast }
    });
  };
  return {
    pages,
    lastIndex,
    load: async(): Promise<void> => {
      const filledPosts = await fillPosts(initialPostListPage.posts);

      setPageRecord(initialPageIndex, {
        status: "loaded",
        postListPage: { posts: filledPosts, isLast: initialPostListPage.isLast }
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
      const startedRequest = remotePostList.fetchPage(searchQuery, index, () => setPageRecord(index, { status: "retrying" }))
        .then(fetchedPostListPage => store(index, fetchedPostListPage))
        .catch(console.error);

      requests.set(index, startedRequest);
      return startedRequest;
    }
  };
}
