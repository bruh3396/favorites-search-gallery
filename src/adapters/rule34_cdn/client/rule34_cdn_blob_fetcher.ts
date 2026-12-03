import { Rule34CdnError } from "@/adapters/rule34_cdn/client/rule34_cdn_error";
import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";

export async function fetchRule34CdnBlob(fetch: Rule34CdnFetch, url: string, init?: RequestInit): Promise<Blob> {
  const throwNetworkError = (cause: unknown): never => {
    if (init?.signal?.aborted === true) {
      throw cause;
    }
    throw new Rule34CdnError("network", { subject: url, cause });
  };
  const response = await fetch(url, init).catch(throwNetworkError);

  if (!response.ok) {
    throw new Rule34CdnError("http", { subject: url, status: response.status });
  }
  return response.blob().catch(throwNetworkError);
}
