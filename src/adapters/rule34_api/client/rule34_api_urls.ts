import { Rule34ApiCredentials } from "@/adapters/rule34_api/client/rule34_api_credentials";
import { Rule34ApiPostBatchRequest } from "@/adapters/rule34_api/client/rule34_api_post_batch_request";

const INDEX_URL = "https://api.rule34.xxx/index.php";

export const RULE34_API_URLS = {
  postBatch: ({ apiKey, userId }: Rule34ApiCredentials, { searchQuery, index, size }: Rule34ApiPostBatchRequest): string => {
    const params = new URLSearchParams({
      page: "dapi", s: "post", q: "index", api_key: apiKey, user_id: userId, tags: searchQuery, pid: String(index), limit: String(size)
    });
    return `${INDEX_URL}?${params}`;
  }
} as const;
