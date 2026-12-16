import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { RemotePages } from "@/core/boundary/ports/remote_pages/remote_pages";

export class MemoryRemotePages implements RemotePages {
  constructor(private readonly memoryClient: Pick<MemoryClient, "readPost">) { }

  public postUrl(postId: string): string {
    return `#post-${postId}`;
  }

  public searchUrl(query: string): string {
    return `#search-${encodeURIComponent(query)}`;
  }

  public wikiUrl(tag: string): string {
    return `#wiki-${encodeURIComponent(tag)}`;
  }

  public accountOptionsUrl(): string {
    return "#account-options";
  }

  public accountUrl(): string {
    return "#account";
  }

  public postsUrl(): string {
    return "#posts";
  }

  public favoritesUrl(userId: string): string {
    return `#favorites-${userId}`;
  }

  public poolsUrl(): string {
    return "#pools";
  }

  public forumUrl(): string {
    return "#forum";
  }

  public fetchApiCredentials(): Promise<string | undefined> {
    return Promise.resolve(undefined);
  }

  public postExists(postId: string): Promise<boolean> {
    return Promise.resolve(this.memoryClient.readPost(postId) !== undefined);
  }
}
