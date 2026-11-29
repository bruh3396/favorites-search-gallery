import { describe, expect, test } from "vitest";
import { refuseCrossOriginFetch } from "@/adapters/browser/fetch/cross_origin_fetch_refuser";

describe("refuseCrossOriginFetch", () => {
  test("rejects like a failed fetch, so callers fall back as on a network error", async() => {
    await expect(refuseCrossOriginFetch("https://wimg.rule34.xxx/a.png")).rejects.toThrow(TypeError);
  });
});
