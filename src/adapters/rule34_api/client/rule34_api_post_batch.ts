import { Post } from "@/core/domain/post/post";

export interface Rule34ApiPostBatch {
  readonly posts: Post[];
  readonly count: number;
}
