import { MockInstance, describe, expect, test, vi } from "vitest";
import { AutocompleteSuggestion } from "@/core/features/autocomplete/autocomplete_suggestion";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { RemoteTagSuggester } from "@/core/features/autocomplete/remote_tag_suggester";
import { TagSuggesterClass } from "@/core/features/autocomplete/tag_suggester";

interface Setup {
  remoteTagSuggester: RemoteTagSuggester;
  scheduler: MemoryScheduler;
  fetch: MockInstance<MemoryRemoteTagSuggestions["fetch"]>;
}

const DELAY = 150;

function setup(): Setup {
  const remoteTagSuggestions = new MemoryRemoteTagSuggestions({
    remoteTagSuggestions: [
      { tagName: "cat", postCount: 2, tagCategory: "general" },
      { tagName: "catgirl", postCount: 40 },
      { tagName: "cats", postCount: 7, tagCategory: "character" }
    ]
  });
  const fetch = vi.spyOn(remoteTagSuggestions, "fetch");
  const scheduler = new MemoryScheduler();
  return { remoteTagSuggester: new RemoteTagSuggester({ delay: DELAY, maxSuggestionCount: 2 }, { remoteTagSuggestions, scheduler }), scheduler, fetch };
}

function suggestAfterDelay(
  { remoteTagSuggester, scheduler }: Pick<Setup, "remoteTagSuggester" | "scheduler">,
  prefix: string
): Promise<readonly AutocompleteSuggestion[]> {
  const suggested = remoteTagSuggester.suggest(prefix);

  scheduler.advance(DELAY);
  return Promise.resolve(suggested);
}

describe("RemoteTagSuggester", () => {
  describe("suggest", () => {
    test("suggests the site's most used tags first, up to the maximum, with their post counts", async() => {
      const autocompleteSuggestions = await suggestAfterDelay(setup(), "cat");

      expect(autocompleteSuggestions.map(({ text, detail }) => [text, detail])).toEqual([["catgirl", "40"], ["cats", "7"]]);
    });

    test("counts a tag the site gives no post count as having none", async() => {
      const remoteTagSuggestions = new MemoryRemoteTagSuggestions({ remoteTagSuggestions: [{ tagName: "cat" }] });
      const scheduler = new MemoryScheduler();
      const remoteTagSuggester = new RemoteTagSuggester({ delay: DELAY, maxSuggestionCount: 2 }, { remoteTagSuggestions, scheduler });
      const autocompleteSuggestions = await suggestAfterDelay({ remoteTagSuggester, scheduler }, "cat");

      expect(autocompleteSuggestions.map(({ detail }) => detail)).toEqual(["0"]);
    });

    test("colors a tag by its category", async() => {
      const autocompleteSuggestions = await suggestAfterDelay(setup(), "cats");

      expect(autocompleteSuggestions[0].textClassName).toBe(TagSuggesterClass.character);
    });

    test("offers only a trailing wildcard, the only kind the site supports", async() => {
      const autocompleteSuggestions = await suggestAfterDelay(setup(), "cats");

      expect(autocompleteSuggestions[0].wildcardText).toBe("cats* ");
    });

    test("asks the site only once typing pauses", () => {
      const { remoteTagSuggester, scheduler, fetch } = setup();

      remoteTagSuggester.suggest("c");
      scheduler.advance(DELAY - 1);
      expect(fetch).not.toHaveBeenCalled();
      scheduler.advance(1);
      expect(fetch.mock.calls).toEqual([["c"]]);
    });

    test("asks only for the last of quickly typed prefixes, answering the others with nothing", async() => {
      const { remoteTagSuggester, scheduler, fetch } = setup();
      const skipped = remoteTagSuggester.suggest("c");

      remoteTagSuggester.suggest("ca");
      scheduler.advance(DELAY);
      expect(await skipped).toEqual([]);
      expect(fetch.mock.calls).toEqual([["ca"]]);
    });

    test("answers a prefix it already asked about without asking again", async() => {
      const { remoteTagSuggester, scheduler, fetch } = setup();

      await suggestAfterDelay({ remoteTagSuggester, scheduler }, "cat");
      expect((await remoteTagSuggester.suggest("cat")).map(({ text }) => text)).toEqual(["catgirl", "cats"]);
      expect(fetch).toHaveBeenCalledOnce();
    });

    test("asks again for a prefix whose request failed", async() => {
      const { remoteTagSuggester, scheduler, fetch } = setup();

      fetch.mockRejectedValueOnce(new Error("offline"));
      await expect(suggestAfterDelay({ remoteTagSuggester, scheduler }, "cat")).rejects.toThrow("offline");
      await suggestAfterDelay({ remoteTagSuggester, scheduler }, "cat");
      expect(fetch).toHaveBeenCalledTimes(2);
    });

    test("suggests nothing for an empty prefix, without asking", () => {
      const { remoteTagSuggester, fetch } = setup();

      expect(remoteTagSuggester.suggest("")).toEqual([]);
      expect(fetch).not.toHaveBeenCalled();
    });
  });
});
