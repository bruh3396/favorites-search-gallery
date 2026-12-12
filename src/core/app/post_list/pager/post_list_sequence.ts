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
  postListService: Pick<PostListService, "readPosts" | "isPastEnd">;
  postListPager: Pick<PostListPager, "shownIndex" | "goTo">;
}

export class PostListSequence implements MediaSequence<Post> {
  constructor(
    private readonly configuration: PostListSequenceConfiguration,
    private readonly dependencies: PostListSequenceDependencies
  ) { }

  public getNext(post: Post): Promise<Post | undefined> {
    return this.step(post, 1, posts => posts[0]);
  }

  public getPrevious(post: Post): Promise<Post | undefined> {
    return this.step(post, -1, posts => posts.at(-1));
  }

  public getNeighbors(post: Post, count: number): Promise<readonly Post[]> {
    const { postListService, postListPager } = this.dependencies;
    const shownIndex = postListPager.shownIndex.peek();
    const posts = untracked(() => [shownIndex - 1, shownIndex, shownIndex + 1].flatMap(index => postListService.readPosts(index) ?? []));
    return Promise.resolve(getItemsAround(posts, findPostIndex(posts, post.id), count + 1).slice(1));
  }

  public positionOf(post: Post): MediaSequencePosition | undefined {
    const { postListService, postListPager } = this.dependencies;
    const shownIndex = postListPager.shownIndex.value;
    const index = findPostIndex(postListService.readPosts(shownIndex)!, post.id);
    return index === -1 ? undefined : { index: (shownIndex * this.configuration.pageSize) + index, total: undefined };
  }

  private async step(post: Post, offset: 1 | -1, pickEdge: (posts: readonly Post[]) => Post | undefined): Promise<Post | undefined> {
    const { postListService, postListPager } = this.dependencies;
    const shownIndex = postListPager.shownIndex.peek();
    const posts = untracked(() => postListService.readPosts(shownIndex))!;
    const index = findPostIndex(posts, post.id);
    const targetIndex = shownIndex + offset;

    if (index === -1) {
      return undefined;
    }

    if (posts[index + offset] !== undefined) {
      return posts[index + offset];
    }

    if (postListService.isPastEnd(targetIndex)) {
      return undefined;
    }
    await postListPager.goTo(targetIndex);
    return postListPager.shownIndex.peek() === targetIndex ? pickEdge(untracked(() => postListService.readPosts(targetIndex))!) : undefined;
  }
}

function findPostIndex(posts: readonly Post[], postId: string): number {
  return posts.findIndex(post => post.id === postId);
}
