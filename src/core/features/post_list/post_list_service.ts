import { Readable, Signal } from "@/core/utils/reactive/signal";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";

export interface PostListServiceDependencies {
  remotePostList: RemotePostList;
}

export interface PostListService {
  readonly page: Readable<PostListPage>;
  showPage(index: number): Promise<void>;
}

export function createPostListService(dependencies: PostListServiceDependencies): PostListService {
  const page = new Signal(dependencies.remotePostList.readInitialPage());
  return {
    page,
    showPage: async(index): Promise<void> => {
      page.value = await dependencies.remotePostList.fetchPage(index, () => { });
    }
  };
}
