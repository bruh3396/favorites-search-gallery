import { MediaSequence } from "@/core/features/lightbox/navigation/media_sequence";
import { MediaSequencePosition } from "@/core/features/lightbox/navigation/media_sequence_position";
import { Post } from "@/core/domain/post/post";
import { PostListFeed } from "@/core/app/post_list/feed/post_list_feed";
import { getItemsAround } from "@/core/utils/collection/array_utilities";

export interface PostListFeedSequenceConfiguration {
  readonly pageSize: number;
}

export interface PostListFeedSequenceDependencies {
  postListFeed: Pick<PostListFeed, "posts" | "firstLoadedPageIndex" | "extendStart" | "extendEnd">;
}

export class PostListFeedSequence implements MediaSequence<Post> {
  constructor(
    private readonly configuration: PostListFeedSequenceConfiguration,
    private readonly dependencies: PostListFeedSequenceDependencies
  ) { }

  public async getNext(post: Post): Promise<Post | undefined> {
    const { postListFeed } = this.dependencies;
    const index = this.indexOf(post);

    if (index === -1) {
      return undefined;
    }

    if (index + 1 >= postListFeed.posts.peek().length) {
      await postListFeed.extendEnd();
    }
    return postListFeed.posts.peek()[index + 1];
  }

  public async getPrevious(post: Post): Promise<Post | undefined> {
    const { postListFeed } = this.dependencies;

    if (this.indexOf(post) === 0) {
      await postListFeed.extendStart();
    }
    const shiftedIndex = this.indexOf(post);
    return shiftedIndex > 0 ? postListFeed.posts.peek()[shiftedIndex - 1] : undefined;
  }

  public getNeighbors(post: Post, count: number): Promise<readonly Post[]> {
    return Promise.resolve(getItemsAround(this.dependencies.postListFeed.posts.peek(), this.indexOf(post), count + 1).slice(1));
  }

  public positionOf(post: Post): MediaSequencePosition | undefined {
    const { postListFeed } = this.dependencies;
    const index = this.indexOf(post, postListFeed.posts.value);
    return index === -1 ? undefined : { index: (postListFeed.firstLoadedPageIndex.value * this.configuration.pageSize) + index, total: undefined };
  }

  private indexOf(post: Post, posts = this.dependencies.postListFeed.posts.peek()): number {
    return posts.findIndex(({ id }) => id === post.id);
  }
}
