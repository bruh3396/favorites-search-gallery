import { Rule34CdnFetch } from "@/adapters/rule34_cdn/client/rule34_cdn_fetch";

interface GmXmlHttpRequestDetails {
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly responseType: "blob";
  onload: (gmResponse: GmResponse) => void;
  onerror: (gmResponse: unknown) => void;
  ontimeout: (gmResponse: unknown) => void;
  onabort: () => void;
}

interface GmResponse {
  readonly status: number;
  readonly responseHeaders: string;
  readonly response: Blob;
}

// eslint-disable-next-line @typescript-eslint/naming-convention -- Tampermonkey's global
declare function GM_xmlhttpRequest(gmXmlHttpRequestDetails:GmXmlHttpRequestDetails): { abort: () => void };

const MIN_RESPONSE_STATUS = 200;

export const gmFetch: Rule34CdnFetch = (url, init) => new Promise((resolve, reject) => {
  const signal = init?.signal ?? null;

  if (signal?.aborted === true) {
    reject(new DOMException("Aborted", "AbortError"));
    return;
  }
  const abortRequest = (): void => request.abort();
  const settle = (): void => signal?.removeEventListener("abort", abortRequest);
  const rejectAsNetworkError = (cause: unknown): void => {
    settle();
    reject(new TypeError("Failed to fetch", { cause }));
  };
  // eslint-disable-next-line new-cap -- Tampermonkey's global
  const request = GM_xmlhttpRequest({
    method: init?.method ?? "GET",
    url,
    headers: { Referer: `${location.origin}/` },
    responseType: "blob",
    onload: gmResponse => {
      if (gmResponse.status < MIN_RESPONSE_STATUS) {
        rejectAsNetworkError(gmResponse);
        return;
      }
      settle();
      resolve(new Response(gmResponse.response, { status: gmResponse.status, headers: parseResponseHeaders(gmResponse.responseHeaders) }));
    },
    onerror: rejectAsNetworkError,
    ontimeout: rejectAsNetworkError,
    onabort: () => {
      settle();
      reject(new DOMException("Aborted", "AbortError"));
    }
  });

  signal?.addEventListener("abort", abortRequest, { once: true });
});

function parseResponseHeaders(responseHeaders: string): Headers {
  const headers = new Headers();

  for (const line of responseHeaders.split(/\r?\n/)) {
    const separatorIndex = line.indexOf(":");

    if (separatorIndex > 0) {
      headers.append(line.slice(0, separatorIndex).trim(), line.slice(separatorIndex + 1).trim());
    }
  }
  return headers;
}
