import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import { Post } from "@/core/domain/post/post";
import { PostListService } from "@/core/features/post_list/post_list_service";
import { getItemsAround } from "@/core/utils/collection/array_utilities";
import { untracked } from "@/core/utils/reactive/signal";
import { when } from "@/core/utils/reactive/when";

export interface PostListSequenceConfiguration {
  readonly pageSize: number;
}

export class PostListSequence implements MediaSequence<Post> {
  constructor(
    private readonly configuration: PostListSequenceConfiguration,
    private readonly postListService: Pick<PostListService, "readPosts" | "shownIndex" | "lastIndex" | "showPage">
  ) { }

  public getNext(post: Post): Promise<Post | undefined> {
    return this.step(post, 1, posts => posts[0]);
  }

  public getPrevious(post: Post): Promise<Post | undefined> {
    return this.step(post, -1, posts => posts.at(-1));
  }

  public getNeighbors(post: Post, count: number): Promise<readonly Post[]> {
    const shownIndex = this.postListService.shownIndex.peek();
    const posts = untracked(() => [shownIndex - 1, shownIndex, shownIndex + 1].flatMap(index => this.postListService.readPosts(index) ?? []));
    return Promise.resolve(getItemsAround(posts, posts.indexOf(post), count + 1).slice(1));
  }

  public positionOf(post: Post): MediaSequencePosition | undefined {
    const shownIndex = this.postListService.shownIndex.value;
    const index = this.postListService.readPosts(shownIndex)?.indexOf(post) ?? -1;
    return index === -1 ? undefined : { index: (shownIndex * this.configuration.pageSize) + index, total: undefined };
  }

  private async step(post: Post, offset: 1 | -1, pickEdge: (posts: readonly Post[]) => Post | undefined): Promise<Post | undefined> {
    const shownIndex = this.postListService.shownIndex.peek();
    const posts = untracked(() => this.postListService.readPosts(shownIndex)) ?? [];
    const index = posts.indexOf(post);
    const targetIndex = shownIndex + offset;

    if (index === -1) {
      return undefined;
    }

    if (posts[index + offset] !== undefined) {
      return posts[index + offset];
    }

    if (!this.exists(targetIndex)) {
      return undefined;
    }
    this.postListService.showPage(targetIndex);
    await when(() => this.postListService.readPosts(targetIndex) !== undefined).wait();
    return this.postListService.shownIndex.peek() === targetIndex ? pickEdge(untracked(() => this.postListService.readPosts(targetIndex)) ?? []) : undefined;
  }

  private exists(index: number): boolean {
    const lastIndex = this.postListService.lastIndex.peek();
    return index >= 0 && (lastIndex === null || index <= lastIndex);
  }
}
