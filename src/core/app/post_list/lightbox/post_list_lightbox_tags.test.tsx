import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Milestone } from "@/core/utils/reactive/milestone";
import { PostListLightboxTags } from "@/core/app/post_list/lightbox/post_list_lightbox_tags";
import { Signal } from "@/core/utils/reactive/signal";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryPartitionViewClass } from "@/core/ui/tag_category_partition_view/tag_category_partition_view";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  tags: Signal<string | undefined>;
  loaded: Milestone;
  copyTag: Mock<(tag: string) => void>;
  openSearchPage: Mock<(query: string) => void>;
  openWikiPage: Mock<(tag: string) => void>;
  fetchMissing: Mock<(tagNames: readonly string[]) => Promise<void>>;
  readGroups: () => string[][];
  findTag: (tag: string) => HTMLElement;
  readMenu: () => string[];
  chooseItem: (label: string) => void;
}

function setup(
  shownTags: string | undefined,
  dictionary: ReadonlyMap<string, TagCategory> = new Map(),
  fetchedTagCategories: ReadonlyMap<string, TagCategory> = new Map()
): Setup {
  const tags = new Signal<string | undefined>(shownTags);
  const loaded = new Milestone();
  const copyTag: Mock<(tag: string) => void> = vi.fn();
  const openSearchPage: Mock<(query: string) => void> = vi.fn();
  const openWikiPage: Mock<(tag: string) => void> = vi.fn();
  const tagCategories = new Map(dictionary);
  const fetchMissing = vi.fn((tagNames: readonly string[]) => {
    tagNames.forEach(tagName => {
      const tagCategory = fetchedTagCategories.get(tagName);

      if (tagCategory !== undefined) {
        tagCategories.set(tagName, tagCategory);
      }
    });
    return Promise.resolve();
  });
  const { result: element, dispose } = render(document, () => (
    <PostListLightboxTags
      tags={tags}
      tagCategoryLibrary={{ loaded, get: tag => tagCategories.get(tag), fetchMissing }}
      copyTag={copyTag}
      openSearchPage={openSearchPage}
      openWikiPage={openWikiPage}
    />
  ));

  document.body.append(element);
  onTestFinished(() => {
    dispose();
    element.remove();
  });
  const readGroups = (): string[][] => [...element.querySelectorAll(`.${TagCategoryPartitionViewClass.group}`)]
    .map(group => [...group.querySelectorAll("button")].map(tag => tag.textContent ?? ""));
  const findTag = (tag: string): HTMLElement => [...element.querySelectorAll("button")].find(button => button.textContent === tag)!;
  const readMenu = (): string[] => [...element.querySelectorAll("[role=menu] [role^=menuitem]")].map(item => item.textContent ?? "");
  const chooseItem = (label: string): void => {
    [...element.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent?.startsWith(label) === true)!.click();
  };
  return { tags, loaded, copyTag, openSearchPage, openWikiPage, fetchMissing, readGroups, findTag, readMenu, chooseItem };
}

describe("PostListLightboxTags", () => {
  test("shows nothing until the dictionary loads", async() => {
    const { readGroups } = setup("solo");

    await flushMicrotasks();
    expect(readGroups()).toEqual([]);
  });

  test("shows nothing without a post", async() => {
    const { loaded, readGroups } = setup(undefined);

    loaded.reach();
    await flushMicrotasks();
    expect(readGroups()).toEqual([]);
  });

  test("groups the post's tags by their dictionary categories", async() => {
    const { loaded, readGroups } = setup("solo some_artist some_character", new Map([["some_artist", "artist"], ["some_character", "character"]]));

    loaded.reach();
    await flushMicrotasks();
    expect(readGroups()).toEqual([["some_artist"], ["some_character"], ["solo"]]);
  });

  test("repairs the cut first and last tags before grouping them", async() => {
    const dictionary = new Map<string, TagCategory>([["solo", "general"], ["some_artist", "artist"], ["some_character", "character"]]);
    const { loaded, readGroups } = setup("olo some_artist some_characte", dictionary);

    loaded.reach();
    await flushMicrotasks();
    expect(readGroups()).toEqual([["some_artist"], ["some_character"], ["solo"]]);
  });

  test("sorts the tags of a group alphabetically", async() => {
    const { loaded, readGroups } = setup("solo blonde smile");

    loaded.reach();
    await flushMicrotasks();
    expect(readGroups()).toEqual([["blonde", "smile", "solo"]]);
  });

  test("shows no tags for a post without any", async() => {
    const { loaded, readGroups } = setup("");

    loaded.reach();
    await flushMicrotasks();
    expect(readGroups()).toEqual([]);
  });

  test("shows only the newest post's tags once the dictionary loads", async() => {
    const { tags, loaded, readGroups } = setup("stale");

    tags.value = "fresh";
    loaded.reach();
    await flushMicrotasks();
    expect(readGroups()).toEqual([["fresh"]]);
  });

  test("fetches the categories of the tags the dictionary lacks, then shows them under those", async() => {
    const { loaded, fetchMissing, readGroups } = setup("solo rare_artist", new Map([["solo", "general"]]), new Map([["rare_artist", "artist"]]));

    loaded.reach();
    await flushMicrotasks();
    expect([fetchMissing.mock.calls, readGroups()]).toEqual([[[["rare_artist"]]], [["rare_artist"], ["solo"]]]);
  });

  test("fetches nothing when the dictionary knows every tag", async() => {
    const { loaded, fetchMissing } = setup("solo", new Map([["solo", "general"]]));

    loaded.reach();
    await flushMicrotasks();
    expect(fetchMissing).not.toHaveBeenCalled();
  });

  test("keeps a newer post's tags when an older post's categories arrive late", async() => {
    const { tags, loaded, fetchMissing, readGroups } = setup("rare_artist", new Map(), new Map([["rare_artist", "artist"]]));
    let finishFetch: () => void = () => undefined;

    fetchMissing.mockReturnValueOnce(new Promise(resolvePromise => {
      finishFetch = resolvePromise;
    }));
    loaded.reach();
    await flushMicrotasks();
    tags.value = "solo";
    await flushMicrotasks();
    finishFetch();
    await flushMicrotasks();
    expect(readGroups()).toEqual([["solo"]]);
  });

  test("lists the tag's Rule34 actions", async() => {
    const { loaded, findTag, readMenu } = setup("solo");

    loaded.reach();
    await flushMicrotasks();
    findTag("solo").click();
    expect(readMenu()).toEqual(["Search Rule34Middle", "Copy", "Rule34 Wiki"]);
  });

  test.each<[string, "openSearchPage" | "copyTag" | "openWikiPage"]>([
    ["Search Rule34", "openSearchPage"],
    ["Copy", "copyTag"],
    ["Rule34 Wiki", "openWikiPage"]
  ])("hands the tag to %s", async(label, handlerName) => {
    const tagsSetup = setup("solo");

    tagsSetup.loaded.reach();
    await flushMicrotasks();
    tagsSetup.findTag("solo").click();
    tagsSetup.chooseItem(label);
    expect(tagsSetup[handlerName].mock.calls).toEqual([["solo"]]);
  });

  test("searches Rule34 for a tag on a middle click", async() => {
    const { loaded, findTag, openSearchPage } = setup("solo");

    loaded.reach();
    await flushMicrotasks();
    findTag("solo").dispatchEvent(new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 }));
    expect(openSearchPage.mock.calls).toEqual([["solo"]]);
  });
});
