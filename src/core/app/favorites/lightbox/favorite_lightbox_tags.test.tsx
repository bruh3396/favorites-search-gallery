import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { Readable, Signal } from "@/core/utils/reactive/signal";
import { h, render } from "@/core/ui/h/h";
import { ExactSearchTerm } from "@/core/domain/search/terms/exact_search_term";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoriteLightboxTags } from "@/core/app/favorites/lightbox/favorite_lightbox_tags";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { TagCategoryPartitionViewClass } from "@/core/ui/tag_category_partition_view/tag_category_partition_view";
import { Token } from "@/core/ui/components/desktop/token/token";
import { flushMicrotasks } from "@/testing/microtask_utilities";

type ShownFavorite = Pick<Favorite, "tags">;

function createFavorite(tags: readonly string[] = []): ShownFavorite {
  return { tags: new Set(tags) };
}

interface TagMenuState {
  favoriteCountByTag?: ReadonlyMap<string, number>;
  matchedFavoriteCountByTag?: ReadonlyMap<string, number>;
  matchedFavoriteCount?: number;
  filters?: Signal<ReadonlyMap<string, ExactSearchTerm>>;
  plainSearchQuery?: string;
}

interface Setup {
  favorite: Signal<ShownFavorite | undefined>;
  getMany: Mock<(names: readonly string[]) => Promise<Map<string, TagCategory>>>;
  readGroups: () => string[][];
  addFilter: Mock<(exactSearchTerm: ExactSearchTerm, favorite: Pick<Favorite, "tags">) => void>;
  search: Mock<(query: string, favorite: Pick<Favorite, "tags">) => void>;
  searchInGrid: Mock<(query: string) => void>;
  copyTag: Mock<(tag: string) => void>;
  openSearchPage: Mock<(query: string) => void>;
  openWikiPage: Mock<(tag: string) => void>;
  clickTag: (tag: string) => void;
  readMenu: () => string[];
  readSelected: () => string[];
  chooseItem: (label: string) => void;
}

function setup(
  shownFavorite: ShownFavorite | undefined,
  categories: ReadonlyMap<string, TagCategory> = new Map(),
  {
    favoriteCountByTag = new Map(), matchedFavoriteCountByTag = new Map(), matchedFavoriteCount = 10, filters = new Signal(new Map()), plainSearchQuery = ""
  }: TagMenuState = {}
): Setup {
  const favorite = new Signal<ShownFavorite | undefined>(shownFavorite);
  const getMany = vi.fn((names: readonly string[]) => Promise.resolve(new Map(names.flatMap(name => {
    const category = categories.get(name);
    return category === undefined ? [] : [[name, category] as const];
  }))));
  const addFilter: Mock<(exactSearchTerm: ExactSearchTerm, favorite: Pick<Favorite, "tags">) => void> = vi.fn();
  const search: Mock<(query: string, favorite: Pick<Favorite, "tags">) => void> = vi.fn();
  const searchInGrid: Mock<(query: string) => void> = vi.fn();
  const copyTag: Mock<(tag: string) => void> = vi.fn();
  const openSearchPage: Mock<(query: string) => void> = vi.fn();
  const openWikiPage: Mock<(tag: string) => void> = vi.fn();
  const isSelectedByTag = new Map<string, Readable<boolean>>();
  const { result: element, dispose } = render(document, () => (
    <FavoriteLightboxTags
      favorite={favorite}
      filters={filters}
      tagCategoryLibrary={{ getMany }}
      countFavoritesWithTag={tag => favoriteCountByTag.get(tag) ?? 1}
      countMatchedFavorites={() => matchedFavoriteCount}
      countFilteredFavorites={exactSearchTerm => matchedFavoriteCountByTag.get(exactSearchTerm.literal) ?? 1}
      isPlainSearch={query => query === plainSearchQuery}
      addFilter={addFilter}
      search={search}
      searchInGrid={searchInGrid}
      copyTag={copyTag}
      openSearchPage={openSearchPage}
      openWikiPage={openWikiPage}
      searchPageShortcut="Middle"
      renderTag={(tag, isSelected, listMenuItems) => {
        isSelectedByTag.set(tag, isSelected);
        return h(Token, { label: tag, selected: isSelected, listItems: listMenuItems });
      }}
    />
  ));

  document.body.append(element);
  onTestFinished(() => {
    dispose();
    element.remove();
  });
  const groupElements = (): HTMLElement[] => [...element.querySelectorAll<HTMLElement>(`.${TagCategoryPartitionViewClass.group}`)];
  const readGroups = (): string[][] => groupElements().map(group => [...group.querySelectorAll("button")].map(tag => tag.textContent ?? ""));
  const clickTag = (tag: string): void => {
    [...element.querySelectorAll("button")].find(button => button.textContent === tag)!.click();
  };
  const readMenu = (): string[] => [...element.querySelectorAll("[role=menu] [role^=menuitem]")].map(item => item.textContent ?? "");
  const readSelected = (): string[] => [...isSelectedByTag].filter(([, isSelected]) => isSelected.value).map(([tag]) => tag);
  const chooseItem = (label: string): void => {
    [...element.querySelectorAll<HTMLElement>("[role^=menuitem]")].find(item => item.textContent?.startsWith(label) === true)!.click();
  };
  return {
    favorite, getMany, addFilter, search, searchInGrid, copyTag, openSearchPage, openWikiPage, readGroups, clickTag, readMenu,
    readSelected, chooseItem
  };
}

describe("FavoriteLightboxTags", () => {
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

  test("puts the rarest tags of a group first", async() => {
    const { readGroups } = setup(createFavorite(["solo", "blonde", "smile"]), new Map(), {
      favoriteCountByTag: new Map([["solo", 900], ["blonde", 40], ["smile", 300]])
    });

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

  test("marks a tag its filters hold as selected", async() => {
    const filters = new Signal(new Map([["solo", new ExactSearchTerm({ value: "solo", isNegated: true })]]));
    const { readSelected } = setup(createFavorite(["solo", "smile"]), new Map(), { filters });

    await flushMicrotasks();
    expect(readSelected()).toEqual(["solo"]);
  });

  test("counts a tag's favorites on the rows that search them", async() => {
    const { clickTag, readMenu } = setup(createFavorite(["solo", "smile"]), new Map(), {
      favoriteCountByTag: new Map([["smile", 900]]), matchedFavoriteCountByTag: new Map([["smile", 40], ["-smile", 860]]), matchedFavoriteCount: 900
    });

    await flushMicrotasks();
    clickTag("smile");
    expect(readMenu()).toEqual(["Search900", "Include40", "Exclude860", "Search in Grid900", "Copy", "Search Rule34Middle", "Rule34 Wiki"]);
  });

  test("marks the filter it already has as applied, without choosing it", async() => {
    const filters = new Signal(new Map([["solo", new ExactSearchTerm({ value: "solo", isNegated: false })]]));
    const { clickTag, readMenu, chooseItem, addFilter } = setup(createFavorite(["solo"]), new Map(), { filters });

    await flushMicrotasks();
    clickTag("solo");
    const filterItem = readMenu()[1];

    chooseItem("Include");
    expect([filterItem, addFilter.mock.calls.length]).toEqual(["IncludeApplied", 0]);
  });

  test("disables a filter that wouldn't change the matched favorites, without marking it applied", async() => {
    const { clickTag, readMenu, chooseItem, addFilter } = setup(createFavorite(["solo"]), new Map(), {
      matchedFavoriteCountByTag: new Map([["solo", 40]]), matchedFavoriteCount: 40
    });

    await flushMicrotasks();
    clickTag("solo");
    const filterItem = readMenu()[1];

    chooseItem("Include");
    expect([filterItem, addFilter.mock.calls.length]).toEqual(["Include40", 0]);
  });

  test.each([
    { filterLiteral: "smile", expectedFilterItems: ["IncludeApplied", "Flip to Exclude1"] },
    { filterLiteral: "-smile", expectedFilterItems: ["Flip to Include1", "ExcludeApplied"] }
  ])("offers flipping the filter $filterLiteral to its opposite", async({ filterLiteral, expectedFilterItems }) => {
    const exactSearchTerm = new ExactSearchTerm({ value: "smile", isNegated: filterLiteral.startsWith("-") });
    const { clickTag, readMenu } = setup(createFavorite(["smile"]), new Map(), {
      matchedFavoriteCountByTag: new Map([[filterLiteral, 10]]), filters: new Signal(new Map([["smile", exactSearchTerm]]))
    });

    await flushMicrotasks();
    clickTag("smile");
    expect(readMenu().slice(1, 3)).toEqual(expectedFilterItems);
  });

  test("adds a filter for a tag of the favorite it shows", async() => {
    const shownFavorite = createFavorite(["solo"]);
    const { clickTag, chooseItem, addFilter } = setup(shownFavorite);

    await flushMicrotasks();
    clickTag("solo");
    chooseItem("Include1");
    expect(addFilter.mock.calls.map(([exactSearchTerm, favorite]) => [exactSearchTerm.literal, favorite])).toEqual([["solo", shownFavorite]]);
  });

  test("disables including a tag no matched favorite carries", async() => {
    const { clickTag, chooseItem, addFilter } = setup(createFavorite(["solo"]), new Map(), { matchedFavoriteCountByTag: new Map([["solo", 0]]) });

    await flushMicrotasks();
    clickTag("solo");
    chooseItem("Include0");
    expect(addFilter).not.toHaveBeenCalled();
  });

  test("adds an exclusion filter for a tag of the favorite it shows", async() => {
    const shownFavorite = createFavorite(["solo"]);
    const { clickTag, chooseItem, addFilter } = setup(shownFavorite);

    await flushMicrotasks();
    clickTag("solo");
    chooseItem("Exclude1");
    expect(addFilter.mock.calls.map(([exactSearchTerm, favorite]) => [exactSearchTerm.literal, favorite])).toEqual([["-solo", shownFavorite]]);
  });

  test("disables excluding a tag every matched favorite carries", async() => {
    const { clickTag, chooseItem, addFilter } = setup(createFavorite(["solo"]), new Map(), { matchedFavoriteCountByTag: new Map([["-solo", 0]]) });

    await flushMicrotasks();
    clickTag("solo");
    chooseItem("Exclude0");
    expect(addFilter).not.toHaveBeenCalled();
  });

  test("searches a tag from the favorite it shows", async() => {
    const shownFavorite = createFavorite(["solo"]);
    const { clickTag, chooseItem, search } = setup(shownFavorite);

    await flushMicrotasks();
    clickTag("solo");
    chooseItem("Search");
    expect(search.mock.calls).toEqual([["solo", shownFavorite]]);
  });

  test("marks searching the tag already searched as current, without choosing it", async() => {
    const { clickTag, readMenu, chooseItem, search } = setup(createFavorite(["solo"]), new Map(), { plainSearchQuery: "solo" });

    await flushMicrotasks();
    clickTag("solo");
    const searchItem = readMenu()[0];

    chooseItem("Search");
    expect([searchItem, search.mock.calls.length]).toEqual(["SearchCurrent", 0]);
  });

  test.each<[string, "searchInGrid" | "copyTag" | "openSearchPage" | "openWikiPage"]>([
    ["Search in Grid", "searchInGrid"],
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
    const { favorite, getMany, readGroups } = setup(undefined);
    let resolveLate: (categories: Map<string, TagCategory>) => void = () => undefined;

    getMany.mockReturnValueOnce(new Promise(resolvePromise => {
      resolveLate = resolvePromise;
    }));
    favorite.value = createFavorite(["stale"]);
    favorite.value = createFavorite(["fresh"]);
    await flushMicrotasks();
    resolveLate(new Map());
    await flushMicrotasks();

    expect(readGroups()).toEqual([["fresh"]]);
  });

  test("shows every tag in one group when the lookup fails", async() => {
    const { favorite, getMany, readGroups } = setup(undefined);

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    getMany.mockRejectedValueOnce(new Error("blocked"));
    favorite.value = createFavorite(["solo"]);
    await flushMicrotasks();

    expect(readGroups()).toEqual([["solo"]]);
  });
});
