import { PostListAutocomplete, createPostListAutocomplete } from "@/core/app/post_list/autocomplete/post_list_autocomplete";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { advanceAndSettle } from "@/testing/microtask_utilities";

interface Setup {
  postListAutocomplete: PostListAutocomplete;
  popup: HTMLElement;
  scheduler: MemoryScheduler;
}

function setup(): Setup {
  const scheduler = new MemoryScheduler();
  const remoteTagSuggestions = new MemoryRemoteTagSuggestions({
    remoteTagSuggestions: [{ tagName: "solo", postCount: 9 }, { tagName: "sole", postCount: 3 }]
  });
  const { result } = render(document, () => {
    const postListAutocomplete = createPostListAutocomplete({ remoteTagSuggestions, scheduler });
    return { postListAutocomplete, popup: h("div", {}, postListAutocomplete.popupChild) };
  });
  return { ...result, scheduler };
}

function readShownSuggestions(popup: HTMLElement): string[] {
  return popup.querySelector("[hidden]") === null ? [...popup.querySelectorAll("[role=option]")].map(option => option.textContent) : [];
}

describe("createPostListAutocomplete", () => {
  test("shows the site's tags for the word being typed, hiding them when there are none", async() => {
    const { postListAutocomplete, popup, scheduler } = setup();

    postListAutocomplete.textAssist.update("sol", 3);
    await advanceAndSettle(scheduler, 0);
    const typedSuggestions = readShownSuggestions(popup);

    postListAutocomplete.textAssist.update("", 0);
    await advanceAndSettle(scheduler, 0);
    expect([typedSuggestions.length, readShownSuggestions(popup)]).toEqual([2, []]);
  });

  test("follows the highlighted suggestion as the active descendant", async() => {
    const { postListAutocomplete, popup, scheduler } = setup();

    postListAutocomplete.textAssist.update("sol", 3);
    await advanceAndSettle(scheduler, 0);
    postListAutocomplete.textAssist.handleKey(new KeyboardEvent("keydown", { key: "ArrowDown" }));
    expect(postListAutocomplete.activeDescendantElement.peek()).toBe(popup.querySelectorAll("[role=option]")[1]);
  });
});
