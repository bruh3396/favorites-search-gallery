import { DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT, FAVORITES_WORKSPACE_SNAPSHOT_CODEC } from "@/core/app/favorites/workspace/favorites_workspace_snapshot";
import { describe, expect, test } from "vitest";
import { DEFAULT_FAVORITES_SEARCH_OPTIONS } from "@/core/features/favorites/search/favorites_search_options";
import { DEFAULT_FAVORITES_TAB_VIEW } from "@/core/app/favorites/workspace/favorites_tab_view";

function readQueries(stored: unknown): string[] | undefined {
  return FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode(stored)?.tabGroupSnapshots
    .flatMap(tabGroupSnapshot => tabGroupSnapshot.snapshots.map(({ favoritesSearchOptions }) => favoritesSearchOptions.query));
}

function storeTabs(...favoritesSearchOptions: readonly unknown[]): unknown {
  return { tabGroupSnapshots: [{ snapshots: favoritesSearchOptions.map(storedOptions => ({ favoritesSearchOptions: storedOptions })) }] };
}

describe("DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT", () => {
  test("holds one blank tab, active", () => {
    const tabSnapshot = { favoritesSearchOptions: DEFAULT_FAVORITES_SEARCH_OPTIONS, favoritesTabView: DEFAULT_FAVORITES_TAB_VIEW };

    expect(DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT).toEqual({
      tabGroupSnapshots: [{ snapshots: [tabSnapshot], activeIndex: 0 }],
      splitViewTabSnapshot: { ...tabSnapshot, isOpen: false }
    });
  });
});

describe("FAVORITES_WORKSPACE_SNAPSHOT_CODEC", () => {
  test("decodes what it encoded", () => {
    const tabSnapshots = ["apple", "banana"].map(query => ({
      favoritesSearchOptions: { ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query },
      favoritesTabView: { groupedTagCategory: "artist" as const, groupSortKey: "name" as const, isGroupSortAscending: true }
    }));
    const favoritesWorkspaceSnapshot = {
      tabGroupSnapshots: [{ snapshots: tabSnapshots, activeIndex: 1 }],
      splitViewTabSnapshot: { ...tabSnapshots[0], isOpen: true }
    };
    const encoded = FAVORITES_WORKSPACE_SNAPSHOT_CODEC.encode(favoritesWorkspaceSnapshot);

    expect(FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode(encoded)).toEqual(favoritesWorkspaceSnapshot);
  });

  test("decodes a stored tab without a view as showing plain posts", () => {
    expect(FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode(storeTabs({ query: "apple" }))?.tabGroupSnapshots[0].snapshots[0].favoritesTabView)
      .toEqual(DEFAULT_FAVORITES_TAB_VIEW);
  });

  test("fills a stored view's invalid fields with their defaults", () => {
    const stored = {
      tabGroupSnapshots: [
        {
          snapshots: [{ favoritesSearchOptions: {}, favoritesTabView: { groupedTagCategory: "fruit", groupSortKey: "name", isGroupSortAscending: "yes" } }]
        }
      ]
    };

    expect(FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode(stored)?.tabGroupSnapshots[0].snapshots[0].favoritesTabView)
      .toEqual({ ...DEFAULT_FAVORITES_TAB_VIEW, groupSortKey: "name" });
  });

  test("decodes a missing split view tab as closed with the default search", () => {
    expect(FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode(storeTabs({ query: "apple" }))?.splitViewTabSnapshot)
      .toEqual(DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT.splitViewTabSnapshot);
  });

  test("fills a stored split view tab's invalid fields with their defaults", () => {
    const stored = {
      ...storeTabs({ query: "apple" }) as object,
      splitViewTabSnapshot: { favoritesSearchOptions: "apple", favoritesTabView: "artist", isOpen: "yes" }
    };

    expect(FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode(stored)?.splitViewTabSnapshot).toEqual(DEFAULT_FAVORITES_WORKSPACE_SNAPSHOT.splitViewTabSnapshot);
  });

  test("activates the first tab when the stored active tab is missing or out of range", () => {
    const tabSnapshots = [{ favoritesSearchOptions: { query: "apple" } }, { favoritesSearchOptions: { query: "banana" } }];

    expect([undefined, 2, -1, 0.5, "1"]
      .map(activeIndex => FAVORITES_WORKSPACE_SNAPSHOT_CODEC
        .decode({ tabGroupSnapshots: [{ snapshots: tabSnapshots, activeIndex }] })?.tabGroupSnapshots[0].activeIndex))
      .toEqual([0, 0, 0, 0, 0]);
  });

  test("drops a stored tab without a search and keeps the rest", () => {
    expect(readQueries(storeTabs("apple", { query: "banana" }))).toEqual(["banana"]);
  });

  test("drops a stored tab that isn't a record and keeps the rest", () => {
    const stored = { tabGroupSnapshots: [{ snapshots: ["apple", { favoritesSearchOptions: { query: "banana" } }] }] };

    expect(readQueries(stored)).toEqual(["banana"]);
  });

  test("fills a stored tab's invalid field with its default", () => {
    const favoritesWorkspaceSnapshot = FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode(storeTabs({ query: "apple", sortKey: "unknown" }));

    expect(favoritesWorkspaceSnapshot?.tabGroupSnapshots[0].snapshots[0].favoritesSearchOptions)
      .toEqual({ ...DEFAULT_FAVORITES_SEARCH_OPTIONS, query: "apple" });
  });

  test.each([-1, 1.5, "1"])("fills a stored tab's shuffle seed %s with the default", shuffleSeed => {
    expect(FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode(storeTabs({ shuffleSeed }))?.tabGroupSnapshots[0].snapshots[0].favoritesSearchOptions.shuffleSeed)
      .toBe(0);
  });

  test("skips a stored tab group left without tabs", () => {
    const stored = { tabGroupSnapshots: [{ snapshots: [] }, { snapshots: [{ favoritesSearchOptions: { query: "apple" } }] }, "pane"] };

    expect(readQueries(stored)).toEqual(["apple"]);
  });

  test("decodes nothing when no stored tab group survives", () => {
    expect(FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode(storeTabs("apple"))).toBeUndefined();
  });

  test("decodes nothing when the stored workspace isn't a record", () => {
    expect(FAVORITES_WORKSPACE_SNAPSHOT_CODEC.decode("workspace")).toBeUndefined();
  });
});
