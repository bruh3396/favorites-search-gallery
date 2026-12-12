import { HostPostList } from "@/core/boundary/ports/host_post_list/host_post_list";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { RULE34_PAGE_SIZE } from "@/adapters/rule34/client/rule34_page_size";
import { Rule34Client } from "@/adapters/rule34/client/rule34_client";
import { Rule34Document } from "@/adapters/rule34/document/rule34_document";

export interface Rule34HostPostListDependencies {
  rule34Client: Pick<Rule34Client, "readPostListPage" | "postListPageUrl">;
  rule34Document: Pick<Rule34Document, "readSearchQuery" | "readPostListPageIndex" | "reflectPostListPage" | "setPaginatorVisible" | "setSidebarVisible">;
}

export class Rule34HostPostList implements HostPostList {
  public readonly pageSize = RULE34_PAGE_SIZE.postList;
  public readonly searchQuery: string;
  public readonly initialPageIndex: number;
  private readonly initialPostListPage: PostListPage;

  constructor(private readonly dependencies: Rule34HostPostListDependencies) {
    this.searchQuery = dependencies.rule34Document.readSearchQuery();
    this.initialPageIndex = dependencies.rule34Document.readPostListPageIndex();
    this.initialPostListPage = dependencies.rule34Client.readPostListPage(this.initialPageIndex);
  }

  public readInitialPage(): PostListPage {
    return this.initialPostListPage;
  }

  public pageUrl(index: number): string {
    return this.dependencies.rule34Client.postListPageUrl(this.searchQuery, index);
  }

  public reflectPage(index: number): void {
    this.dependencies.rule34Document.reflectPostListPage(index);
  }

  public setPaginatorVisible(visible: boolean): void {
    this.dependencies.rule34Document.setPaginatorVisible(visible);
  }

  public setSidebarVisible(visible: boolean): void {
    this.dependencies.rule34Document.setSidebarVisible(visible);
  }
}
