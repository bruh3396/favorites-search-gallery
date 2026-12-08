import { Mock, describe, expect, test, vi } from "vitest";
import { FrozenCobaltRemoteTagDictionary } from "@/adapters/frozen_cobalt/ports/remote_tag_dictionary/frozen_cobalt_remote_tag_dictionary";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";
import { advanceAndSettle } from "@/testing/microtask_utilities";
import { createFrozenCobaltTagDictionary } from "@/adapters/frozen_cobalt/testing/frozen_cobalt_tag_dictionary";

type Fetch = Mock<(url: string, init: RequestInit) => Promise<Response>>;

const URL = "https://cdn.frozen-cobalt.test/tag_dictionary/tag_dictionary_v2.bin";
const REQUEST_TIMEOUT = 1_000;

function answerWith(body: BodyInit, status = 200): Fetch {
  return vi.fn(() => Promise.resolve(new Response(body, { status })));
}

async function fetchTagDictionary(fetch: Fetch): Promise<TagCategoryLookup> {
  const scheduler = new MemoryScheduler();
  const fetched = new FrozenCobaltRemoteTagDictionary({ url: URL, requestTimeout: REQUEST_TIMEOUT }, { scheduler, fetch }).fetch();

  fetched.catch(() => { });
  await advanceAndSettle(scheduler, REQUEST_TIMEOUT);
  return fetched;
}

describe("FrozenCobaltRemoteTagDictionary", () => {
  test("finds categories in the downloaded dictionary", async() => {
    const tagCategoryLookup = await fetchTagDictionary(answerWith(createFrozenCobaltTagDictionary(new Map([["mileena", "character"]]))));

    expect([tagCategoryLookup("mileena"), tagCategoryLookup("female")]).toEqual(["character", undefined]);
  });

  test("fetches the url it was given", async() => {
    const fetch = answerWith(createFrozenCobaltTagDictionary(new Map([["female", "general"]])));

    await fetchTagDictionary(fetch);
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([URL]);
  });

  test("rejects a malformed dictionary", async() => {
    await expect(fetchTagDictionary(answerWith(""))).rejects.toMatchObject({ reason: "malformed" });
  });

  test("rejects with the status when the server answers with an error", async() => {
    await expect(fetchTagDictionary(answerWith("", 404))).rejects.toMatchObject({ reason: "http", status: 404 });
  });

  test("rejects as a network failure when the request can't be sent", async() => {
    const blocked = new TypeError("Failed to fetch");

    await expect(fetchTagDictionary(vi.fn(() => Promise.reject(blocked)))).rejects.toMatchObject({ reason: "network", cause: blocked });
  });

  test("aborts a request that outlasts the timeout", async() => {
    const fetch: Fetch = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    }));

    await expect(fetchTagDictionary(fetch)).rejects.toMatchObject({ reason: "timeout" });
  });
});
