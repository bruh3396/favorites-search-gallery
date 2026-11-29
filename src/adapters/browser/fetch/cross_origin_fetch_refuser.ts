export function refuseCrossOriginFetch(url: string): Promise<Response> {
  return Promise.reject(new TypeError(`Failed to fetch ${url}: no cross-origin fetch here`));
}
