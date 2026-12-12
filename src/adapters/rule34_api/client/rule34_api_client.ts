import { MediaMinter } from "@/core/domain/media/media_minter";
import { RULE34_API_URLS } from "@/adapters/rule34_api/client/rule34_api_urls";
import { Rule34ApiCredentials } from "@/adapters/rule34_api/client/rule34_api_credentials";
import { Rule34ApiError } from "@/adapters/rule34_api/client/rule34_api_error";
import { Rule34ApiPostBatch } from "@/adapters/rule34_api/client/rule34_api_post_batch";
import { Rule34ApiPostBatchRequest } from "@/adapters/rule34_api/client/rule34_api_post_batch_request";
import { parseRule34ApiPostBatch } from "@/adapters/rule34_api/client/rule34_api_post_batch_parser";

export interface Rule34ApiClientDependencies {
  fetch: (url: string) => Promise<Response>;
  mintMedia: MediaMinter;
}

export class Rule34ApiClient {
  constructor(private readonly dependencies: Rule34ApiClientDependencies) { }

  public async fetchPostBatch(rule34ApiCredentials: Rule34ApiCredentials, rule34ApiPostBatchRequest: Rule34ApiPostBatchRequest): Promise<Rule34ApiPostBatch> {
    const url = RULE34_API_URLS.postBatch(rule34ApiCredentials, rule34ApiPostBatchRequest);
    const response = await this.dependencies.fetch(url).catch((cause: unknown) => {
      throw new Rule34ApiError("network", { cause });
    });

    if (!response.ok) {
      throw new Rule34ApiError("http", { status: response.status });
    }
    return parseRule34ApiPostBatch(await response.text(), this.dependencies.mintMedia);
  }
}
