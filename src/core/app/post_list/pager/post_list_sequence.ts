import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import { Post } from "@/core/domain/post/post";
import { PostListPager } from "@/core/app/post_list/pager/post_list_pager";
import { PostListService } from "@/core/features/post_list/post_list_service";
import { getItemsAround } from "@/core/utils/collection/array_utilities";
import { untracked } from "@/core/utils/reactive/signal";

export interface PostListSequenceConfiguration {
  readonly pageSize: number;
}

export interface PostListSequenceDependencies {
  postListService: Pick<PostListService, "readPosts" | "isPastEnd" | "request">;
  postListPager: Pick<PostListPager, "shownIndex" | "findNearbyPageIndex">;
}

export class PostListSequence implements MediaSequence<Post> {
  constructor(
    private readonly configuration: PostListSequenceConfiguration,
    private readonly dependencies: PostListSequenceDependencies
  ) { }

  public getNext(post: Post): Promise<Post | undefined> {
    return this.findNeighbor(post, 1);
  }

  public getPrevious(post: Post): Promise<Post | undefined> {
    return this.findNeighbor(post, -1);
  }

  public getNeighbors(post: Post, count: number): Promise<readonly Post[]> {
    const { postListService, postListPager } = this.dependencies;
    const shownIndex = postListPager.shownIndex.peek();
    const posts = untracked(() => [shownIndex - 1, shownIndex, shownIndex + 1].flatMap(index => postListService.readPosts(index) ?? []));
    return Promise.resolve(getItemsAround(posts, findPostIndex(posts, post.id), count + 1).slice(1));
  }

  public positionOf(post: Post): MediaSequencePosition | undefined {
    const { postListService, postListPager } = this.dependencies;
    const pageIndex = postListPager.findNearbyPageIndex(post.id);

    if (pageIndex === undefined) {
      return undefined;
    }
    return { index: (pageIndex * this.configuration.pageSize) + findPostIndex(postListService.readPosts(pageIndex)!, post.id), total: undefined };
  }

  private async findNeighbor(post: Post, offset: 1 | -1): Promise<Post | undefined> {
    const { postListService, postListPager } = this.dependencies;
    const pageIndex = untracked(() => postListPager.findNearbyPageIndex(post.id));

    if (pageIndex === undefined) {
      return undefined;
    }
    const posts = untracked(() => postListService.readPosts(pageIndex))!;
    const neighborPost = posts[findPostIndex(posts, post.id) + offset];
    const targetIndex = pageIndex + offset;

    if (neighborPost !== undefined) {
      return neighborPost;
    }

    if (postListService.isPastEnd(targetIndex)) {
      return undefined;
    }
    await postListService.request(targetIndex);
    return untracked(() => postListService.readPosts(targetIndex))?.at(offset === 1 ? 0 : -1);
  }
}

function findPostIndex(posts: readonly Post[], postId: string): number {
  return posts.findIndex(post => post.id === postId);
}
