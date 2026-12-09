import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { RULE34_PAGE_SIZE } from "@/adapters/rule34/client/rule34_page_size";
import { RateLimiter } from "@/core/utils/async/rate_limiter";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { Rule34Client } from "@/adapters/rule34/client/rule34_client";
import { Rule34Document } from "@/adapters/rule34/document/rule34_document";
import { Rule34Error } from "@/adapters/rule34/client/rule34_error";
import { Scheduler } from "@/core/utils/time/scheduler";

export interface Rule34RemotePostListDependencies {
  rule34Client: Pick<Rule34Client, "readPostListPage" | "fetchPostListPage" | "postListPageUrl">;
  rule34Document: Pick<Rule34Document, "readSearchQuery" | "readPostListPageIndex">;
  scheduler: Scheduler;
}

const PAGE_RATE_LIMIT = { concurrency: 1, ratePerSecond: 0.2 };
const RETRY_DELAY = 60_000;

export class Rule34RemotePostList implements RemotePostList {
  public readonly pageSize = RULE34_PAGE_SIZE.postList;
  public readonly searchQuery: string;
  private readonly rateLimiter: RateLimiter;
  private readonly initialPostListPage: PostListPage;

  constructor(private readonly dependencies: Rule34RemotePostListDependencies) {
    const initialIndex = dependencies.rule34Document.readPostListPageIndex();

    this.searchQuery = dependencies.rule34Document.readSearchQuery();
    this.rateLimiter = new RateLimiter(PAGE_RATE_LIMIT, dependencies.scheduler);
    this.initialPostListPage = { index: initialIndex, posts: dependencies.rule34Client.readPostListPage(initialIndex) };
  }

  public readInitialPage(): PostListPage {
    return this.initialPostListPage;
  }

  public fetchPage(index: number, onRetry: () => void): Promise<PostListPage> {
    return this.rateLimiter.run(() => this.fetchUntilLoaded(index, onRetry));
  }

  public pageUrl(index: number): string {
    return this.dependencies.rule34Client.postListPageUrl(this.searchQuery, index);
  }

  private async fetchUntilLoaded(index: number, onRetry: () => void): Promise<PostListPage> {
    while (true) {
      try {
        return { index, posts: await this.dependencies.rule34Client.fetchPostListPage(this.searchQuery, index) };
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
