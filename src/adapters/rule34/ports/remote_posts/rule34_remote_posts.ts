import { isMissingPageRule34Error, isRetryableRule34Error } from "@/adapters/rule34/client/rule34_error";
import { CategorizedPost } from "@/core/domain/post/categorized_post";
import { Post } from "@/core/domain/post/post";
import { PostPurgedError } from "@/core/boundary/ports/remote_posts/post_purged_error";
import { RandomSource } from "@/core/boundary/ports/random_source/random_source";
import { RemotePosts } from "@/core/boundary/ports/remote_posts/remote_posts";
import { Retrier } from "@/core/utils/async/retrier";
import { Rule34Client } from "@/adapters/rule34/client/rule34_client";
import { Scheduler } from "@/core/boundary/ports/scheduler/scheduler";
import { createExponentialBackoff } from "@/core/utils/async/exponential_backoff";

export interface Rule34RemotePostsDependencies {
  rule34Client: Pick<Rule34Client, "fetchPostPage">;
  scheduler: Scheduler;
  randomSource: RandomSource;
}

const MAX_FETCH_ATTEMPTS = 3;
const RETRY_BASE_DELAY = 1_000;

export class Rule34RemotePosts implements RemotePosts {
  private readonly retrier: Retrier;

  constructor(private readonly dependencies: Rule34RemotePostsDependencies) {
    this.retrier = new Retrier({ maxAttempts: MAX_FETCH_ATTEMPTS }, {
      scheduler: dependencies.scheduler,
      computeDelay: createExponentialBackoff({ baseDelay: RETRY_BASE_DELAY }, dependencies.randomSource),
      isRetryable: isRetryableRule34Error
    });
  }

  public fetch(post: Pick<Post, "id">): Promise<CategorizedPost> {
    return this.retrier.retry(() => this.dependencies.rule34Client.fetchPostPage(post.id)).catch((error: unknown) => {
      throw isMissingPageRule34Error(error) ? new PostPurgedError(post.id) : error;
    });
  }
}
