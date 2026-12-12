import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { PostListPage } from "@/core/domain/post_list/post_list_page";
import { RemotePostList } from "@/core/boundary/ports/remote_post_list/remote_post_list";

export interface MemoryRemotePostListConfiguration {
  readonly pageSize: number;
}

export class MemoryRemotePostList implements RemotePostList {
  constructor(private readonly configuration: MemoryRemotePostListConfiguration, private readonly memoryClient: Pick<MemoryClient, "readPostListPage">) { }

  public fetchPage(_searchQuery: string, index: number): Promise<PostListPage> {
    return Promise.resolve(this.memoryClient.readPostListPage(this.configuration.pageSize, index));
  }
}
