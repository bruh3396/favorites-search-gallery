import { CategorizedPost } from "@/core/domain/post/categorized_post";
import { MediaMinter } from "@/core/domain/media/media_minter";
import { Post } from "@/core/domain/post/post";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { RULE34_PAGE_SIZE } from "@/adapters/rule34/client/rule34_page_size";
import { RULE34_URLS } from "@/adapters/rule34/client/rule34_urls";
import { RateLimiter } from "@/core/utils/async/rate_limiter";
import { Retrier } from "@/core/utils/async/retrier";
import { Rule34Document } from "@/adapters/rule34/document/rule34_document";
import { Rule34Fetch } from "@/adapters/rule34/client/rule34_fetch";
import { Scheduler } from "@/core/utils/time/scheduler";
import { isRetryableRule34Error } from "@/adapters/rule34/client/rule34_error";
import { parseRule34AccountOptions } from "@/adapters/rule34/client/rule34_account_options_parser";
import { parseRule34FavoritesPage } from "@/adapters/rule34/client/rule34_favorites_page_parser";
import { parseRule34PostListPage } from "@/adapters/rule34/client/rule34_post_list_page_parser";
import { parseRule34PostPage } from "@/adapters/rule34/client/rule34_post_page_parser";
import { parseRule34ProfileFavoriteCount } from "@/adapters/rule34/client/rule34_profile_favorite_count_parser";
import { parseRule34UserId } from "@/adapters/rule34/client/rule34_user_id_parser";
import { sendRule34Request } from "@/adapters/rule34/client/rule34_request_sender";

export interface Rule34ClientDependencies {
  fetch: Rule34Fetch;
  scheduler: Scheduler;
  mintMedia: MediaMinter;
  rule34Document: Pick<Rule34Document, "isFirstFavoritesPage" | "keepPaginator">;
}

const PAGE_RATE_LIMIT = { concurrency: 1, ratePerSecond: 0.33 };
const USER_ID_FETCH_ATTEMPTS = 4;
const USER_ID_FETCH_RETRY_DELAY = 1_000;

export class Rule34Client {
  private readonly favoritesFetches = new Set<Promise<void>>();
  private readonly rateLimiter: RateLimiter;
  private readonly userIdRetrier: Retrier;

  constructor(private readonly dependencies: Rule34ClientDependencies) {
    this.rateLimiter = new RateLimiter(PAGE_RATE_LIMIT, dependencies.scheduler);
    this.userIdRetrier = new Retrier({ maxAttempts: USER_ID_FETCH_ATTEMPTS }, {
      scheduler: dependencies.scheduler,
      computeDelay: (): number => USER_ID_FETCH_RETRY_DELAY,
      isRetryable: isRetryableRule34Error
    });
  }

  public readFirstFavoritesPage(): Post[] | null {
    if (!this.dependencies.rule34Document.isFirstFavoritesPage()) {
      return null;
    }
    const favoritePosts = parseRule34FavoritesPage(document, this.dependencies.mintMedia);
    return favoritePosts.length > 0 ? favoritePosts : null;
  }

  public readPostListPage(pageIndex: number): PostListPage {
    const { posts, paginator } = parseRule34PostListPage(document, this.dependencies.mintMedia);

    this.dependencies.rule34Document.keepPaginator(pageIndex, paginator);
    return createPostListPage(posts);
  }

  public postUrl(postId: string): string {
    return RULE34_URLS.post(postId);
  }

  public postListUrl(searchQuery: string, pageIndex = 0): string {
    return RULE34_URLS.postList(searchQuery, pageIndex);
  }

  public wikiUrl(tag: string): string {
    return RULE34_URLS.wiki(tag);
  }

  public accountOptionsUrl(): string {
    return RULE34_URLS.accountOptions();
  }

  public accountUrl(): string {
    return RULE34_URLS.accountHome();
  }

  public poolListUrl(): string {
    return RULE34_URLS.poolList();
  }

  public forumUrl(): string {
    return RULE34_URLS.forum();
  }

  public favoritesUrl(userId: string): string {
    return RULE34_URLS.favoritesPage(userId, 0);
  }

  public async fetchFavoritesPage(userId: string, pageIndex: number): Promise<Post[]> {
    const html = await this.fetchHtml(RULE34_URLS.favoritesPage(userId, pageIndex));
    return parseRule34FavoritesPage(new DOMParser().parseFromString(html, "text/html"), this.dependencies.mintMedia);
  }

  public async fetchFavoriteCount(userId: string): Promise<number> {
    const html = await this.rateLimiter.run(() => this.fetchHtml(RULE34_URLS.profile(userId)));
    return parseRule34ProfileFavoriteCount(html);
  }

  public fetchUserId(): Promise<string> {
    return this.userIdRetrier.retry(async() => parseRule34UserId(await this.fetchHtml(RULE34_URLS.accountHome())));
  }

  public async fetchApiCredentials(): Promise<string | undefined> {
    const accountOptionsUrl = RULE34_URLS.accountOptions();
    const rule34AccountOptions = parseRule34AccountOptions(await this.fetchHtml(accountOptionsUrl));

    if (rule34AccountOptions === undefined || new URLSearchParams(rule34AccountOptions.apiCredentials).get("api_key") !== "") {
      return rule34AccountOptions?.apiCredentials;
    }
    const html = await this.fetchHtml(accountOptionsUrl, { method: "POST", body: rule34AccountOptions.apiKeyGenerationForm });
    return parseRule34AccountOptions(html)?.apiCredentials;
  }

  public async fetchPostListPage(searchQuery: string, pageIndex: number): Promise<PostListPage> {
    const html = await this.fetchHtml(RULE34_URLS.postList(searchQuery, pageIndex));
    const { posts, paginator } = parseRule34PostListPage(new DOMParser().parseFromString(html, "text/html"), this.dependencies.mintMedia);

    this.dependencies.rule34Document.keepPaginator(pageIndex, paginator);
    return createPostListPage(posts);
  }

  public async fetchPostPage(postId: string): Promise<CategorizedPost> {
    await Promise.all(this.favoritesFetches);
    const html = await this.rateLimiter.run(() => this.fetchHtml(RULE34_URLS.post(postId)));
    return parseRule34PostPage(html, this.dependencies.mintMedia);
  }

  public prioritizeFavorites<T>(fetchFavorites: () => Promise<T>): Promise<T> {
    const running = fetchFavorites();
    const settled = running.then(() => { }, () => { });

    this.favoritesFetches.add(settled);
    settled.then(() => this.favoritesFetches.delete(settled));
    return running;
  }

  private async fetchHtml(url: string, init?: RequestInit): Promise<string> {
    return (await sendRule34Request(this.dependencies.fetch, url, init)).text();
  }
}

function createPostListPage(posts: Post[]): PostListPage {
  return { posts, isLast: posts.length < RULE34_PAGE_SIZE.postList };
}
