import { isMissingPageRule34Error, isRetryableRule34Error } from "@/adapters/rule34/client/rule34_error";
import { RandomSource } from "@/core/utils/random/random_source";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";
import { Retrier } from "@/core/utils/async/retrier";
import { Rule34Client } from "@/adapters/rule34/client/rule34_client";
import { Scheduler } from "@/core/utils/time/scheduler";
import { createExponentialBackoff } from "@/core/utils/async/exponential_backoff";

export interface Rule34RemotePagesDependencies {
  rule34Client: Pick<
    Rule34Client,
    | "postUrl" | "postListUrl" | "wikiUrl" | "accountOptionsUrl" | "accountUrl" | "poolListUrl" | "forumUrl" | "favoritesUrl"
    | "fetchApiCredentials" | "fetchPostPage"
  >;
  scheduler: Scheduler;
  randomSource: RandomSource;
}

const MAX_FETCH_ATTEMPTS = 3;
const RETRY_BASE_DELAY = 1_000;

export class Rule34RemotePages implements RemotePages {
  private readonly retrier: Retrier;

  constructor(private readonly dependencies: Rule34RemotePagesDependencies) {
    this.retrier = new Retrier({ maxAttempts: MAX_FETCH_ATTEMPTS }, {
      scheduler: dependencies.scheduler,
      computeDelay: createExponentialBackoff({ baseDelay: RETRY_BASE_DELAY }, dependencies.randomSource),
      isRetryable: isRetryableRule34Error
    });
  }

  public postUrl(postId: string): string {
    return this.dependencies.rule34Client.postUrl(postId);
  }

  public searchUrl(query: string): string {
    return this.dependencies.rule34Client.postListUrl(query);
  }

  public wikiUrl(tag: string): string {
    return this.dependencies.rule34Client.wikiUrl(tag);
  }

  public accountOptionsUrl(): string {
    return this.dependencies.rule34Client.accountOptionsUrl();
  }

  public accountUrl(): string {
    return this.dependencies.rule34Client.accountUrl();
  }

  public postsUrl(): string {
    return this.dependencies.rule34Client.postListUrl("");
  }

  public favoritesUrl(userId: string): string {
    return this.dependencies.rule34Client.favoritesUrl(userId);
  }

  public poolsUrl(): string {
    return this.dependencies.rule34Client.poolListUrl();
  }

  public forumUrl(): string {
    return this.dependencies.rule34Client.forumUrl();
  }

  public fetchApiCredentials(): Promise<string | undefined> {
    return this.dependencies.rule34Client.fetchApiCredentials();
  }

  public postExists(postId: string): Promise<boolean> {
    return this.retrier.retry(() => this.dependencies.rule34Client.fetchPostPage(postId)).then(
      () => true,
      (error: unknown) => {
        if (isMissingPageRule34Error(error)) {
          return false;
        }
        throw error;
      }
    );
  }
}
