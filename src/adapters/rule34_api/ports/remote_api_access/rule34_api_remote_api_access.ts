import { RemoteApiAccess } from "@/core/boundary/ports/remote_api_access/remote_api_access";
import { Rule34ApiClient } from "@/adapters/rule34_api/client/rule34_api_client";
import { Rule34ApiError } from "@/adapters/rule34_api/client/rule34_api_error";
import { Rule34ApiPostBatchRequest } from "@/adapters/rule34_api/client/rule34_api_post_batch_request";
import { parseRule34ApiCredentials } from "@/adapters/rule34_api/client/rule34_api_credentials_parser";

export interface Rule34ApiRemoteApiAccessDependencies {
  rule34ApiClient: Pick<Rule34ApiClient, "fetchPostBatch">;
}

const VERIFICATION_REQUEST: Rule34ApiPostBatchRequest = { searchQuery: "", index: 0, size: 0 };

export class Rule34ApiRemoteApiAccess implements RemoteApiAccess {
  constructor(private readonly dependencies: Rule34ApiRemoteApiAccessDependencies) { }

  public async verify(apiCredentials: string): ReturnType<RemoteApiAccess["verify"]> {
    const rule34ApiCredentials = parseRule34ApiCredentials(apiCredentials);

    if (rule34ApiCredentials === undefined) {
      return "unrecognized";
    }

    if (rule34ApiCredentials.apiKey === "") {
      return "missingKey";
    }

    try {
      await this.dependencies.rule34ApiClient.fetchPostBatch(rule34ApiCredentials, VERIFICATION_REQUEST);
      return "accepted";
    } catch (error) {
      if (error instanceof Rule34ApiError && error.reason === "rejected") {
        return "rejected";
      }
      throw error;
    }
  }
}
