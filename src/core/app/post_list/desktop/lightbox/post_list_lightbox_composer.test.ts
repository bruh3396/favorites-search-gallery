import { Mock, afterEach, describe, expect, test, vi } from "vitest";
import { DEFAULT_LIGHTBOX_KEY_BINDINGS } from "@/core/features/lightbox/desktop/commands/default_lightbox_key_bindings";
import { FavoriteAddResult } from "@/core/features/favorites/actions/favorite_add_result";
import { ListSequence } from "@/core/features/lightbox/navigation/list_sequence";
import { MediaResolver } from "@/core/domain/media/media_resolver";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemorySizeObserver } from "@/adapters/memory/ports/size_observer/memory_size_observer";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Milestone } from "@/core/utils/reactive/milestone";
import { POST_LIST_APP_STORAGE_SCHEMA } from "@/core/app/post_list/desktop/post_list_app_storage_schema";
import { Signal } from "@/core/utils/reactive/signal";
import { composePostListLightbox } from "@/core/app/post_list/desktop/lightbox/post_list_lightbox_composer";
import { createPost } from "@/testing/post";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { flushMicrotasks } from "@/testing/microtask_utilities";
import { render } from "@/core/ui/h/h";

interface Setup {
  view: HTMLElement;
  open: Mock<(url: string) => void>;
  copyText: Mock<(text: string, message: string) => void>;
  add: Mock<(postId: string) => Promise<FavoriteAddResult>>;
}

async function setup(...tagsByPost: readonly string[]): Promise<Setup> {
  const posts = tagsByPost.map((tags, index) => createPost({ id: String(index + 1), tags, media: { kind: "image", locator: `images/${index + 1}` } }));
  const postListPreferences = createStoredTree(POST_LIST_APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["postList"]).postList;
  const loaded = new Milestone();
  const open = vi.fn<(url: string) => void>();
  const copyText = vi.fn<(text: string, message: string) => void>();
  const add = vi.fn<(postId: string) => Promise<FavoriteAddResult>>(() => Promise.resolve("added"));
  const postListLightbox = composePostListLightbox({
    scheduler: new MemoryScheduler(), sizeObserver: new MemorySizeObserver(), viewport: new MemoryViewport(), remoteMedia: new MemoryRemoteMedia(),
    mediaResolver: new MediaResolver(media => Promise.resolve(media)),
    lightboxActions: { openPostPage: vi.fn(), openOriginal: vi.fn(), download: vi.fn(), copyId: vi.fn() },
    lightboxKeyBindings: new Signal({ ...DEFAULT_LIGHTBOX_KEY_BINDINGS, addFavorite: ["e"] }),
    locateItem: () => undefined,
    postListPreferences,
    favoritesActions: { add, isFavorited: () => false },
    tagCategoryLibrary: { loaded, get: () => undefined, fetchMissing: () => Promise.resolve() },
    navigator: { open },
    remotePages: { searchUrl: query => `search/${query}`, wikiUrl: tag => `wiki/${tag}` },
    copyText,
    announce: vi.fn()
  });
  const { result: view } = render(document, () => postListLightbox.createView());

  document.body.append(view);
  postListLightbox.lightbox.open(new ListSequence(new Signal(posts)), posts[0]!);
  loaded.reach();
  await flushMicrotasks();
  return { view, open, copyText, add };
}

function chooseTagItem(view: HTMLElement, tag: string, itemText: string): void {
  [...view.querySelectorAll<HTMLElement>("button")].find(button => button.textContent === tag)!.click();
  [...view.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent?.startsWith(itemText) === true)!.click();
}

afterEach(() => {
  document.body.replaceChildren();
});

describe("composePostListLightbox", () => {
  test("shows the shown post's tags in the details", async() => {
    const { view } = await setup("solo smile");

    expect(["solo", "smile"].map(tag => [...view.querySelectorAll("button")].some(button => button.textContent === tag))).toEqual([true, true]);
  });

  test("copies a tag, announcing it", async() => {
    const { view, copyText } = await setup("solo");

    chooseTagItem(view, "solo", "Copy");
    expect(copyText.mock.calls).toEqual([["solo", "Copied solo"]]);
  });

  test.each([
    ["Search Rule34", "search/solo"],
    ["Rule34 Wiki", "wiki/solo"]
  ])("opens %s for a tag", async(itemText, url) => {
    const { view, open } = await setup("solo");

    chooseTagItem(view, "solo", itemText);
    expect(open.mock.calls).toEqual([[url]]);
  });

  test("searches Rule34 for a tag on a middle click", async() => {
    const { view, open } = await setup("solo");

    [...view.querySelectorAll<HTMLElement>("button")].find(button => button.textContent === "solo")!
      .dispatchEvent(new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }));
    expect(open.mock.calls).toEqual([["search/solo"]]);
  });

  test("adds the post it shows to the favorites", async() => {
    const { view, add } = await setup("solo");

    view.dispatchEvent(new KeyboardEvent("keydown", { key: "e" }));
    expect(add.mock.calls).toEqual([["1"]]);
  });
});
