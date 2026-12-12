import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { RateLimiter } from "@/core/utils/async/rate_limiter";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { Rule34Client } from "@/adapters/rule34/client/rule34_client";
import { Rule34Error } from "@/adapters/rule34/client/rule34_error";
import { Scheduler } from "@/core/utils/time/scheduler";

export interface Rule34RemotePostListDependencies {
  rule34Client: Pick<Rule34Client, "fetchPostListPage">;
  scheduler: Scheduler;
}

const PAGE_RATE_LIMIT = { concurrency: 1, ratePerSecond: 0.2 };
const RETRY_DELAY = 60_000;

export class Rule34RemotePostList implements RemotePostList {
  private readonly rateLimiter: RateLimiter;

  constructor(private readonly dependencies: Rule34RemotePostListDependencies) {
    this.rateLimiter = new RateLimiter(PAGE_RATE_LIMIT, dependencies.scheduler);
  }

  public fetchPage(searchQuery: string, index: number, onRetry: () => void): Promise<PostListPage> {
    return this.rateLimiter.run(() => this.fetchUntilLoaded(searchQuery, index, onRetry));
  }

  private async fetchUntilLoaded(searchQuery: string, index: number, onRetry: () => void): Promise<PostListPage> {
    while (true) {
      try {
        return await this.dependencies.rule34Client.fetchPostListPage(searchQuery, index);
      } catch (error) {
        if (!(error instanceof Rule34Error)) {
          console.error(error);
        }
        onRetry();
        await this.dependencies.scheduler.sleep(RETRY_DELAY);
      }
    }
  }
}
