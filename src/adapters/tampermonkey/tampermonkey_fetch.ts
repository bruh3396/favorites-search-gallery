interface GmResponse {
  readonly status: number;
  readonly statusText: string;
  readonly response: Blob | null;
}

interface GmRequest {
  readonly url: string;
  readonly method: string;
  readonly responseType: "blob";
  onload: (gmResponse: GmResponse) => void;
  onerror: () => void;
  ontimeout: () => void;
}

declare const GM_xmlhttpRequest: (gmRequest: GmRequest) => { abort: () => void };

const NULL_BODY_STATUSES: ReadonlySet<number> = new Set([101, 204, 205, 304]);

export function tampermonkeyFetch(url: string, init?: RequestInit): Promise<Response> {
  const signal = init?.signal ?? undefined;

  if (signal?.aborted === true) {
    return Promise.reject(signal.reason);
  }
  return new Promise((resolve, reject) => {
    const fail = (): void => {
      signal?.removeEventListener("abort", abort);
      reject(new TypeError(`Failed to fetch ${url}`));
    };
    const gmRequest = GM_xmlhttpRequest({
      url,
      method: init?.method ?? "GET",
      responseType: "blob",
      onload: ({ status, statusText, response }) => {
        signal?.removeEventListener("abort", abort);

        if (status < 200 || status > 599) {
          reject(new TypeError(`Failed to fetch ${url}: status ${status}`));
          return;
        }
        resolve(new Response(NULL_BODY_STATUSES.has(status) ? null : response, { status, statusText }));
      },
      onerror: fail,
      ontimeout: fail
    });

    function abort(): void {
      gmRequest.abort();
      reject(signal?.reason);
    }

    signal?.addEventListener("abort", abort, { once: true });
  });
}
