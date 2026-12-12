import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { PostListUnavailableError } from "@/core/boundary/ports/remote_post_list/post_list_unavailable_error";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";

export interface FallbackRemotePostListDependencies {
  primaryRemotePostList: RemotePostList;
  fallbackRemotePostList: RemotePostList;
}

export class FallbackRemotePostList implements RemotePostList {
  constructor(private readonly dependencies: FallbackRemotePostListDependencies) { }

  public fetchPage(searchQuery: string, index: number, onRetry: () => void): Promise<PostListPage> {
    return this.dependencies.primaryRemotePostList.fetchPage(searchQuery, index, onRetry).catch((error: unknown) => {
      if (!(error instanceof PostListUnavailableError)) {
        throw error;
      }
      return this.dependencies.fallbackRemotePostList.fetchPage(searchQuery, index, onRetry);
    });
  }
}
