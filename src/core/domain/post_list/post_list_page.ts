import { Post } from "@/core/domain/post/post";

export interface PostListPage {
  readonly posts: readonly Readonly<Post>[];
  readonly isLast: boolean;
}
