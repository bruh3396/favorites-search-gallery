import { PostListPage } from "@/core/domain/post_list/post_list_page";

export interface RemotePostList {
  fetchPage: (searchQuery: string, index: number, onRetry: () => void) => Promise<PostListPage>;
}
