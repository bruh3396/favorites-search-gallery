import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";

export async function fetchRule34CdnBlob(fetch: Rule34CdnFetch, url: string, init?: RequestInit): Promise<Blob> {
  const response = await fetch(url, init);

  if (!response.ok) {
    throw new Error(`${url} answered ${response.status}`);
  }
  return response.blob();
}
