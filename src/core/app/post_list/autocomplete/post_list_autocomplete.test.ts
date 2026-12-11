import { PostListAutocomplete, createPostListAutocomplete } from "@/core/app/post_list/autocomplete/post_list_autocomplete";
import { describe, expect, test } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { MemoryRemoteTagSuggestions } from "@/adapters/memory/ports/remote_tag_suggestions/memory_remote_tag_suggestions";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Signal } from "@/core/utils/reactive/signal";
import { Snippet } from "@/core/domain/snippet/snippet";
import { advanceAndSettle } from "@/testing/microtask_utilities";
import { createSnippet } from "@/testing/snippet";

interface Setup {
  postListAutocomplete: PostListAutocomplete;
  popup: HTMLElement;
  scheduler: MemoryScheduler;
  usedSnippetNames: string[];
}

function setup(snippets: readonly Snippet[] = []): Setup {
  const scheduler = new MemoryScheduler();
  const remoteTagSuggestions = new MemoryRemoteTagSuggestions({
    remoteTagSuggestions: [{ tagName: "solo", postCount: 9 }, { tagName: "sole", postCount: 3 }]
  });
  const usedSnippetNames: string[] = [];
  const snippetLibrary = {
    snippets: new Signal(snippets),
    recordUse: (name: string): Promise<void> => {
      usedSnippetNames.push(name);
      return Promise.resolve();
    }
  };
  const { result } = render(document, () => {
    const postListAutocomplete = createPostListAutocomplete({ remoteTagSuggestions, snippetLibrary, scheduler });
    return { postListAutocomplete, popup: h("div", {}, postListAutocomplete.popupChild) };
  });
  return { ...result, scheduler, usedSnippetNames };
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

  test("lists the best suggestion at the bottom, nearest the field, with the user's snippets before the site's tags", async() => {
    const { postListAutocomplete, popup, scheduler } = setup([createSnippet({ name: "solo_female", query: "solo female" })]);

    postListAutocomplete.textAssist.update("sol", 3);
    await advanceAndSettle(scheduler, 0);
    expect(readShownSuggestions(popup).map(text => text.replace(/\d+$/, ""))).toEqual(["sole", "solo", "solo_femalesolo female"]);
  });

  test("moves the highlight up the list on ↑, away from the field", async() => {
    const { postListAutocomplete, popup, scheduler } = setup();

    postListAutocomplete.textAssist.update("sol", 3);
    await advanceAndSettle(scheduler, 0);
    postListAutocomplete.textAssist.handleKey(new KeyboardEvent("keydown", { key: "ArrowUp" }));
    expect(postListAutocomplete.activeDescendantElement.peek()).toBe(popup.querySelectorAll("[role=option]")[0]);
  });

  test("inserts an accepted snippet's query and records its use", async() => {
    const { postListAutocomplete, scheduler, usedSnippetNames } = setup([createSnippet({ name: "solo_female", query: "solo female" })]);
    const insertedTexts: string[] = [];

    postListAutocomplete.textAssist.textEdits.on(textEdit => insertedTexts.push(textEdit.text));
    postListAutocomplete.textAssist.update("sol", 3);
    await advanceAndSettle(scheduler, 0);
    postListAutocomplete.textAssist.handleKey(new KeyboardEvent("keydown", { key: "Tab" }));
    expect([insertedTexts, usedSnippetNames]).toEqual([["solo female "], ["solo_female"]]);
  });

});
