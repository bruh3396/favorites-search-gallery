import { PostListPage } from "@/core/domain/post_list/post_list_page";

export interface HostPostList {
  readonly pageSize: number;
  readonly searchQuery: string;
  readonly initialPageIndex: number;
  readInitialPage: () => PostListPage;
  pageUrl: (index: number) => string;
  reflectPage: (index: number) => void;
  setPaginatorVisible: (visible: boolean) => void;
  setSidebarVisible: (visible: boolean) => void;
}
