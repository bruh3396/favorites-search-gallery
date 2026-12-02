import { PostListPage } from "@/core/domain/post_list/post_list_page";

export interface RemotePostList {
  readonly pageSize: number;
  readInitialPage: () => PostListPage;
  fetchPage: (index: number, onRetry: () => void) => Promise<PostListPage>;
}
