import { HostPostList } from "@/core/boundary/ports/host_post_list/host_post_list";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { PostListPage } from "@/core/domain/post_list/post_list_page";

export interface MemoryHostPostListConfiguration {
  readonly pageSize: number;
  readonly initialPageIndex: number;
}

export class MemoryHostPostList implements HostPostList {
  public readonly pageSize: number;
  public readonly searchQuery = "";
  public readonly initialPageIndex: number;
  public reflectedPageIndex: number | null = null;
  public paginatorVisible = true;
  public sidebarVisible = true;
  private readonly initialPostListPage: PostListPage;

  constructor(configuration: MemoryHostPostListConfiguration, memoryClient: Pick<MemoryClient, "readPostListPage">) {
    this.pageSize = configuration.pageSize;
    this.initialPageIndex = configuration.initialPageIndex;
    this.initialPostListPage = memoryClient.readPostListPage(configuration.pageSize, configuration.initialPageIndex);
  }

  public readInitialPage(): PostListPage {
    return this.initialPostListPage;
  }

  public pageUrl(index: number): string {
    return `#page-${index}`;
  }

  public reflectPage(index: number): void {
    this.reflectedPageIndex = index;
  }

  public setPaginatorVisible(visible: boolean): void {
    this.paginatorVisible = visible;
  }

  public setSidebarVisible(visible: boolean): void {
    this.sidebarVisible = visible;
  }
}
