import { FavoriteLightboxTags, FavoriteLightboxTagsClass } from "@/core/app/favorites/lightbox/favorite_lightbox_tags";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { h, render } from "@/core/ui/h/h";
import { Favorite } from "@/core/features/favorites/favorite";
import LIGHTBOX_TAGS_CSS from "@/core/app/favorites/lightbox/favorite_lightbox_tags.css?inline";
import { Signal } from "@/core/utils/reactive/signal";
import { TagCategory } from "@/core/domain/tag_category/tag_category";
import { expectClassesStyled } from "@/testing/css_utilities";
import { flushMicrotasks } from "@/testing/microtask_utilities";

type ShownFavorite = Pick<Favorite, "tags">;

function createFavorite(tags: readonly string[] = []): ShownFavorite {
  return { tags: new Set(tags) };
}

interface Setup {
  favorite: Signal<ShownFavorite | undefined>;
  resolve: Mock<(names: readonly string[]) => Promise<Map<string, TagCategory>>>;
  readGroups: () => string[][];
  readCategories: () => string[];
  search: Mock<(query: string, favorite: Pick<Favorite, "tags">) => void>;
  exitToSearch: Mock<(query: string) => void>;
  copyTag: Mock<(tag: string) => void>;
  openSearchPage: Mock<(query: string) => void>;
  openWikiPage: Mock<(tag: string) => void>;
  clickTag: (tag: string) => void;
  readMenu: () => string[];
  chooseItem: (label: string) => void;
}

function setup(
  shownFavorite: ShownFavorite | undefined,
  categories: ReadonlyMap<string, TagCategory> = new Map(),
  favoriteCountByTag: ReadonlyMap<string, number> = new Map()
): Setup {
  const favorite = new Signal<ShownFavorite | undefined>(shownFavorite);
  const resolve = vi.fn((names: readonly string[]) => Promise.resolve(new Map(names.flatMap(name => {
    const category = categories.get(name);
    return category === undefined ? [] : [[name, category] as const];
  }))));
  const search: Mock<(query: string, favorite: Pick<Favorite, "tags">) => void> = vi.fn();
  const exitToSearch: Mock<(query: string) => void> = vi.fn();
  const copyTag: Mock<(tag: string) => void> = vi.fn();
  const openSearchPage: Mock<(query: string) => void> = vi.fn();
  const openWikiPage: Mock<(tag: string) => void> = vi.fn();
  const { result: element, dispose } = render(document, () => (
    <FavoriteLightboxTags
      favorite={favorite}
      tagCategoryResolver={{ resolve }}
      countFavoritesWithTag={tag => favoriteCountByTag.get(tag) ?? 1}
      search={search}
      exitToSearch={exitToSearch}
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
  const groupElements = (): HTMLElement[] => [...element.querySelectorAll<HTMLElement>(`.${FavoriteLightboxTagsClass.group}`)];
  const readGroups = (): string[][] => groupElements().map(group => [...group.querySelectorAll("button")].map(tag => tag.textContent ?? ""));
  const readCategories = (): string[] => groupElements().map(group => group.dataset.category ?? "");
  const clickTag = (tag: string): void => {
    [...element.querySelectorAll("button")].find(button => button.textContent === tag)!.click();
  };
  const readMenu = (): string[] => [...element.querySelectorAll("[role=menu] [role^=menuitem]")].map(item => item.textContent ?? "");
  const chooseItem = (label: string): void => {
    [...element.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent?.startsWith(label) === true)!.click();
  };
  return {
    favorite, resolve, search, exitToSearch, copyTag, openSearchPage, openWikiPage, readGroups, readCategories, clickTag, readMenu, chooseItem
  };
}

describe("FavoriteLightboxTags", () => {
  test("styles every class it sets", () => {
    expectClassesStyled(FavoriteLightboxTagsClass, LIGHTBOX_TAGS_CSS);
  });

  test("shows nothing without a favorite", async() => {
    const { readGroups } = setup(undefined);

    await flushMicrotasks();
    expect(readGroups()).toEqual([]);
  });

  test("groups the favorite's tags by their saved categories", async() => {
    const { readGroups } = setup(createFavorite(["solo", "alice", "tracer"]), new Map([["alice", "artist"], ["tracer", "character"]]));

    await flushMicrotasks();
    expect(readGroups()).toEqual([["alice"], ["tracer"], ["solo"]]);
  });

  test("orders groups artist, character, copyright, meta, general", async() => {
    const categories = new Map<string, TagCategory>([
      ["highres", "metadata"],
      ["solo", "general"],
      ["overwatch", "copyright"],
      ["tracer", "character"],
      ["alice", "artist"]
    ]);
    const { readCategories } = setup(createFavorite([...categories.keys()]), categories);

    await flushMicrotasks();
    expect(readCategories()).toEqual(["artist", "character", "copyright", "metadata", "general"]);
  });

  test("puts the rarest tags of a group first", async() => {
    const { readGroups } = setup(createFavorite(["solo", "blonde", "smile"]), new Map(), new Map([["solo", 900], ["blonde", 40], ["smile", 300]]));

    await flushMicrotasks();
    expect(readGroups()).toEqual([["blonde", "smile", "solo"]]);
  });

  test("sorts equally rare tags alphabetically", async() => {
    const { readGroups } = setup(createFavorite(["solo", "blonde", "smile"]));

    await flushMicrotasks();
    expect(readGroups()).toEqual([["blonde", "smile", "solo"]]);
  });

  test("shows every tag of a long group", async() => {
    const tags = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];
    const { readGroups } = setup(createFavorite(tags));

    await flushMicrotasks();
    expect(readGroups()).toEqual([tags]);
  });

  test("puts uncategorized and unknown tags under general", async() => {
    const { readGroups, readCategories } = setup(createFavorite(["mystery", "unsaved"]), new Map([["mystery", "unknown"]]));

    await flushMicrotasks();
    expect([readCategories(), readGroups()]).toEqual([["general"], [["mystery", "unsaved"]]]);
  });

  test("shows no groups for a favorite without tags", async() => {
    const { readGroups } = setup(createFavorite());

    await flushMicrotasks();
    expect(readGroups()).toEqual([]);
  });

  test("counts a tag's favorites on the rows that search them", async() => {
    const { clickTag, readMenu } = setup(createFavorite(["solo", "smile"]), new Map(), new Map([["smile", 900]]));

    await flushMicrotasks();
    clickTag("smile");
    expect(readMenu()).toEqual(["Step Through All900", "Search in Grid900", "Copy", "Search Rule34", "Rule34 Wiki"]);
  });

  test("searches a tag from the favorite it shows", async() => {
    const shownFavorite = createFavorite(["solo"]);
    const { clickTag, chooseItem, search } = setup(shownFavorite);

    await flushMicrotasks();
    clickTag("solo");
    chooseItem("Step Through All");
    expect(search.mock.calls).toEqual([["solo", shownFavorite]]);
  });

  test.each<[string, "exitToSearch" | "copyTag" | "openSearchPage" | "openWikiPage"]>([
    ["Search in Grid", "exitToSearch"],
    ["Copy", "copyTag"],
    ["Search Rule34", "openSearchPage"],
    ["Rule34 Wiki", "openWikiPage"]
  ])("hands the tag to %s", async(label, handlerName) => {
    const tagsSetup = setup(createFavorite(["solo"]));

    await flushMicrotasks();
    tagsSetup.clickTag("solo");
    tagsSetup.chooseItem(label);
    expect(tagsSetup[handlerName].mock.calls).toEqual([["solo"]]);
  });

  test("shows a newer favorite's tags when an older lookup resolves late", async() => {
    const { favorite, resolve, readGroups } = setup(undefined);
    let resolveLate: (categories: Map<string, TagCategory>) => void = () => undefined;

    resolve.mockReturnValueOnce(new Promise(resolvePromise => {
      resolveLate = resolvePromise;
    }));
    favorite.value = createFavorite(["stale"]);
    favorite.value = createFavorite(["fresh"]);
    await flushMicrotasks();
    resolveLate(new Map());
    await flushMicrotasks();

    expect(readGroups()).toEqual([["fresh"]]);
  });

  test("shows every tag under general when the lookup fails", async() => {
    const { favorite, resolve, readGroups, readCategories } = setup(undefined);

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    resolve.mockRejectedValueOnce(new Error("blocked"));
    favorite.value = createFavorite(["solo"]);
    await flushMicrotasks();

    expect([readCategories(), readGroups()]).toEqual([["general"], [["solo"]]]);
  });
});
