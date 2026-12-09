import { PostListPage } from "@/core/domain/post_list/post_list_page";

export interface RemotePostList {
  readonly pageSize: number;
  readonly searchQuery: string;
  readInitialPage: () => PostListPage;
  fetchPage: (index: number, onRetry: () => void) => Promise<PostListPage>;
  pageUrl: (index: number) => string;
}
