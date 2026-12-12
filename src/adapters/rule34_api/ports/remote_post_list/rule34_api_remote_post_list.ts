import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { PostListUnavailableError } from "@/core/boundary/ports/remote_post_list/post_list_unavailable_error";
import { RateLimiter } from "@/core/utils/async/rate_limiter";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";
import { Rule34ApiClient } from "@/adapters/rule34_api/client/rule34_api_client";
import { Rule34ApiCredentials } from "@/adapters/rule34_api/client/rule34_api_credentials";
import { Rule34ApiError } from "@/adapters/rule34_api/client/rule34_api_error";
import { Rule34ApiPostBatch } from "@/adapters/rule34_api/client/rule34_api_post_batch";
import { Rule34ApiPostBatchRequest } from "@/adapters/rule34_api/client/rule34_api_post_batch_request";
import { Scheduler } from "@/core/utils/time/scheduler";
import { parseRule34ApiCredentials } from "@/adapters/rule34_api/client/rule34_api_credentials_parser";
import { parseSearchQuery } from "@/core/domain/search/syntax/parsers/search_query_parser";

export interface Rule34ApiRemotePostListConfiguration {
  readonly pageSize: number;
  readonly blacklistedTags: readonly string[];
  readonly isAiFilterEnabled: boolean;
}

export interface Rule34ApiRemotePostListDependencies {
  rule34ApiClient: Pick<Rule34ApiClient, "fetchPostBatch">;
  readApiCredentials: () => string;
  onRejected: (apiCredentials: string) => void;
  scheduler: Scheduler;
}

const MAX_BATCH_SIZE = 1_000;
const BATCH_RATE_LIMIT = { concurrency: 1, ratePerSecond: 1 };
const RETRY_DELAY = 60_000;
const AI_GENERATED_TAG = "ai_generated";

export class Rule34ApiRemotePostList implements RemotePostList {
  private readonly rateLimiter: RateLimiter;
  private readonly pagesPerBatch: number;
  private readonly cachedBatches = new Map<number, Promise<Rule34ApiPostBatch>>();
  private cachedSearchQuery = "";
  private rejectedApiCredentials?: string;

  constructor(private readonly configuration: Rule34ApiRemotePostListConfiguration, private readonly dependencies: Rule34ApiRemotePostListDependencies) {
    this.rateLimiter = new RateLimiter(BATCH_RATE_LIMIT, dependencies.scheduler);
    this.pagesPerBatch = Math.floor(MAX_BATCH_SIZE / configuration.pageSize);
  }

  public async fetchPage(searchQuery: string, index: number, onRetry: () => void): Promise<PostListPage> {
    const apiCredentials = this.dependencies.readApiCredentials();
    const rule34ApiCredentials = parseRule34ApiCredentials(apiCredentials);

    if (rule34ApiCredentials === undefined || rule34ApiCredentials.apiKey === "" || apiCredentials === this.rejectedApiCredentials) {
      throw new PostListUnavailableError();
    }
    const rule34ApiPostBatchRequest = {
      searchQuery: this.appendExclusions(searchQuery),
      index: Math.floor(index / this.pagesPerBatch),
      size: this.pagesPerBatch * this.configuration.pageSize
    };
    const rule34ApiPostBatch = await this.fetchBatch(rule34ApiCredentials, rule34ApiPostBatchRequest, onRetry).catch(() => {
      this.rejectedApiCredentials = apiCredentials;
      this.dependencies.onRejected(apiCredentials);
      throw new PostListUnavailableError();
    });
    return this.slicePage(rule34ApiPostBatch, index);
  }

  private fetchBatch(
    rule34ApiCredentials: Rule34ApiCredentials,
    rule34ApiPostBatchRequest: Rule34ApiPostBatchRequest,
    onRetry: () => void
  ): Promise<Rule34ApiPostBatch> {
    const { searchQuery, index } = rule34ApiPostBatchRequest;

    if (searchQuery !== this.cachedSearchQuery) {
      this.cachedBatches.clear();
      this.cachedSearchQuery = searchQuery;
    }
    const cachedBatch = this.cachedBatches.get(index);

    if (cachedBatch !== undefined) {
      return cachedBatch;
    }
    const fetchedBatch = this.rateLimiter.run(() => this.fetchUntilLoaded(rule34ApiCredentials, rule34ApiPostBatchRequest, onRetry));

    this.cachedBatches.set(index, fetchedBatch);
    fetchedBatch.catch(() => {
      if (this.cachedBatches.get(index) === fetchedBatch) {
        this.cachedBatches.delete(index);
      }
    });
    return fetchedBatch;
  }

  private appendExclusions(searchQuery: string): string {
    const { searchTerms, orGroups } = parseSearchQuery<never>(searchQuery);
    const searchedTags = new Set([...searchTerms, ...orGroups.flat()]
      .filter(searchTerm => searchTerm instanceof ExactSearchTerm && !searchTerm.isNegated)
      .map(searchTerm => searchTerm.value));
    const excludedTags = this.configuration.blacklistedTags.filter(tag => !searchedTags.has(tag));

    if (this.configuration.isAiFilterEnabled) {
      excludedTags.push(AI_GENERATED_TAG);
    }
    const exclusions = excludedTags.map(tag => new ExactSearchTerm({ value: tag, isNegated: true }).literal);
    return [searchQuery, ...exclusions].join(" ");
  }

  private async fetchUntilLoaded(
    rule34ApiCredentials: Rule34ApiCredentials,
    rule34ApiPostBatchRequest: Rule34ApiPostBatchRequest,
    onRetry: () => void
  ): Promise<Rule34ApiPostBatch> {
    while (true) {
      try {
        return await this.dependencies.rule34ApiClient.fetchPostBatch(rule34ApiCredentials, rule34ApiPostBatchRequest);
      } catch (error) {
        if (error instanceof Rule34ApiError && error.reason === "rejected") {
          throw error;
        }

        if (!(error instanceof Rule34ApiError)) {
          console.error(error);
        }
        onRetry();
        await this.dependencies.scheduler.sleep(RETRY_DELAY);
      }
    }
  }

  private slicePage({ posts, count }: Rule34ApiPostBatch, index: number): PostListPage {
    const { pageSize } = this.configuration;
    const start = (index % this.pagesPerBatch) * pageSize;
    return { posts: posts.slice(start, start + pageSize), isLast: (index + 1) * pageSize >= count };
  }
}
