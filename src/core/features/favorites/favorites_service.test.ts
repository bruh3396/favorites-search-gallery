import { FavoritesService, createFavoritesService } from "@/core/features/favorites/favorites_service";
import { describe, expect, test, vi } from "vitest";
import { Emitter } from "@/core/utils/reactive/emitter";
import { FavoritesSearch } from "@/core/features/favorites/search/favorites_search";
import { MemoryClient } from "@/adapters/memory/client/memory_client";
import { MemoryLocalFavorites } from "@/adapters/memory/ports/local_favorites/memory_local_favorites";
import { MemoryLocalPosts } from "@/adapters/memory/ports/local_posts/memory_local_posts";
import { MemoryRandomSource } from "@/adapters/memory/ports/random_source/memory_random_source";
import { MemoryRemoteFavorites } from "@/adapters/memory/ports/remote_favorites/memory_remote_favorites";
import { MemoryRemoteMedia } from "@/adapters/memory/ports/remote_media/memory_remote_media";
import { MemoryRemotePages } from "@/adapters/memory/ports/remote_pages/memory_remote_pages";
import { MemoryRemotePosts } from "@/adapters/memory/ports/remote_posts/memory_remote_posts";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Post } from "@/core/domain/post/post";
import { PostLibrary } from "@/core/features/favorites/load/post_library";
import { StoredValue } from "@/core/utils/storage/stored_value";
import { TagCategory } from "@/core/domain/tag/tag_category";
import { buildFavoritesSearchOptions } from "@/core/features/favorites/testing/favorites_search_options_builder";
import { createPost } from "@/testing/post";
import { createStoredValue } from "@/testing/stored_value";
import { flushMicrotasks } from "@/testing/microtask_utilities";

interface Setup {
  favoritesService: FavoritesService;
  favoritesSearch: FavoritesSearch;
  localFavorites: MemoryLocalFavorites;
  hydratedPostIds: string[];
}

interface Created {
  favoritesService: FavoritesService;
  memoryClient: MemoryClient;
  localFavorites: MemoryLocalFavorites;
  newFavoritePostIds: StoredValue<readonly string[]>;
}

function create(
  posts: Post[],
  { userOwnsFavorites = true, categoryByTag = new Map() }: { userOwnsFavorites?: boolean; categoryByTag?: ReadonlyMap<string, TagCategory> } = {}
): Created {
  const memoryClient = new MemoryClient(posts);
  const localFavorites = new MemoryLocalFavorites();
  const scheduler = new MemoryScheduler();
  const tagCategoriesLoaded = new Milestone();
  const newFavoritePostIds = createStoredValue<readonly string[]>(["9"]);

  tagCategoriesLoaded.reach();
  const favoritesService = createFavoritesService({ userOwnsFavorites, userLoggedIn: true, blacklistedTags: [] }, {
    localFavorites,
    remoteFavorites: new MemoryRemoteFavorites({ pageSize: 50 }, memoryClient),
    remotePages: new MemoryRemotePages(memoryClient),
    scheduler,
    postLibrary: new PostLibrary({
      localPosts: new MemoryLocalPosts(),
      saveTagCategories: (): Promise<void> => Promise.resolve(),
      remotePosts: new MemoryRemotePosts(memoryClient),
      remoteMedia: new MemoryRemoteMedia(),
      tagCategoryLookup: (): undefined => undefined,
      scheduler
    }),
    randomSource: new MemoryRandomSource([0.25, 0.5]),
    tagCategoryLookup: tag => categoryByTag.get(tag),
    tagCategoriesLoaded,
    tagCategoriesSaved: new Emitter<readonly string[]>(),
    newFavoritePostIds
  });
  return { favoritesService, memoryClient, localFavorites, newFavoritePostIds };
}

async function setup(posts: Post[], { localPostIds = [] }: { localPostIds?: string[] } = {}): Promise<Setup> {
  const { favoritesService, localFavorites } = create(posts);
  const hydratedPostIds: string[] = [];

  await localFavorites.setAll(localPostIds);
  const favoritesSearch = createStartedSearch(favoritesService);

  favoritesService.hydrated.on(favorite => hydratedPostIds.push(favorite.id));
  await favoritesService.load();
  return { favoritesService, favoritesSearch, localFavorites, hydratedPostIds };
}

function readPostIds(memoryClient: MemoryClient): string[] {
  return memoryClient.readFavorites().map(post => post.id);
}

function createStartedSearch(favoritesService: FavoritesService): FavoritesSearch {
  const favoritesSearch = favoritesService.createSearch({ options: buildFavoritesSearchOptions() });

  favoritesSearch.start();
  return favoritesSearch;
}

function createTaggedPosts(...tags: string[]): Post[] {
  return tags.map((tag, index) => createPost({ id: String(index + 1), tags: tag }));
}

function getResultPostIds(favoritesSearch: FavoritesSearch): string[] {
  return favoritesSearch.matchedFavorites.value.map(favorite => favorite.id);
}

describe("createFavoritesService", () => {
  test("loads the remote favorites and shows them all", async() => {
    const { favoritesService, favoritesSearch } = await setup(createTaggedPosts("apple", "banana", "cherry"));

    expect(favoritesService.loadState.value.phase).toBe("loaded");
    expect(getResultPostIds(favoritesSearch)).toEqual(["1", "2", "3"]);
  });

  test("forgets the favorites added elsewhere once the user's own favorites load", async() => {
    const { favoritesService, newFavoritePostIds } = create(createTaggedPosts("apple"));

    await favoritesService.load();
    expect(newFavoritePostIds.peek()).toEqual([]);
  });

  test("keeps the favorites added elsewhere when someone else's favorites load", async() => {
    const { favoritesService, newFavoritePostIds } = create(createTaggedPosts("apple"), { userOwnsFavorites: false });

    await favoritesService.load();
    expect(newFavoritePostIds.peek()).toEqual(["9"]);
  });

  test("keeps the favorites added elsewhere when the load is interrupted", async() => {
    const { favoritesService, newFavoritePostIds } = create(createTaggedPosts("apple"));
    const fetchAll = vi.spyOn(MemoryRemoteFavorites.prototype, "fetchAll").mockRejectedValue(new Error("blocked"));

    await favoritesService.load();
    fetchAll.mockRestore();
    expect([favoritesService.loadState.value.phase, newFavoritePostIds.peek()]).toEqual(["interrupted", ["9"]]);
  });

  test("becomes searchable once favorites are loaded", async() => {
    const { favoritesService } = await setup(createTaggedPosts("apple"));

    expect(favoritesService.searchable.reached).toBe(true);
  });

  test("never becomes searchable without favorites", async() => {
    const { favoritesService } = await setup([]);

    expect([favoritesService.loadState.value.phase, favoritesService.searchable.reached]).toEqual(["loaded", false]);
  });
  test("counts the loaded favorites carrying a tag", async() => {
    const { favoritesService } = await setup(createTaggedPosts("apple", "banana", "apple"));

    expect(favoritesService.countFavoritesWithTag("apple")).toBe(2);
  });

  test("groups favorites under the loaded tags of a category", async() => {
    const { favoritesService } = create(createTaggedPosts("apple", "apple banana", "cherry"), {
      categoryByTag: new Map([["apple", "artist"], ["banana", "artist"], ["cherry", "character"]])
    });
    const favoritesSearch = createStartedSearch(favoritesService);

    await favoritesService.load();
    await flushMicrotasks();
    expect(favoritesService.groupFavoritesByTag("artist", favoritesSearch.matchedFavorites.value).map(({ term, count }) => [term, count]))
      .toEqual([["apple", 2], ["banana", 1]]);
  });

  test("finds the loaded tags by prefix", async() => {
    const { favoritesService } = await setup(createTaggedPosts("apple", "apricot", "banana"));

    expect(favoritesService.getTagsStartingWith("ap")).toEqual(["apple", "apricot"]);
  });

  test("shows the favorites matching the typed query", async() => {
    const { favoritesSearch } = await setup(createTaggedPosts("apple", "banana", "apple"));

    favoritesSearch.submit("apple");
    expect(getResultPostIds(favoritesSearch)).toEqual(["1", "3"]);
  });

  test("keeps each search apart", async() => {
    const { favoritesService, favoritesSearch } = await setup(createTaggedPosts("apple", "banana", "apple"));
    const otherFavoritesSearch = createStartedSearch(favoritesService);

    favoritesSearch.submit("apple");
    otherFavoritesSearch.submit("banana");
    expect([getResultPostIds(favoritesSearch), getResultPostIds(otherFavoritesSearch)]).toEqual([["1", "3"], ["2"]]);
  });

  test("publishes each placeholder once it is hydrated", async() => {
    const remoteFavoritePosts = ["1", "2"].map(id => createPost({ id, media: { kind: "image", locator: `${id}.jpg` } }));
    const { hydratedPostIds } = await setup(remoteFavoritePosts, { localPostIds: ["1", "2"] });

    await flushMicrotasks();
    expect(hydratedPostIds.toSorted()).toEqual(["1", "2"]);
  });

  test("treats every favorite on the user's own page as favorited", async() => {
    const { favoritesService } = await setup(createTaggedPosts("apple"));

    expect(favoritesService.isFavorited("1")).toBe(true);
  });

  test("blocks removing a favorite from the user's own favorites until loading finishes", async() => {
    const { favoritesService, memoryClient } = create(createTaggedPosts("apple"));

    expect(await favoritesService.actions.remove("1")).toBe(false);
    expect(readPostIds(memoryClient)).toEqual(["1"]);
    await favoritesService.load();
    expect(await favoritesService.actions.remove("1")).toBe(true);
  });

  test("removes a favorite from another user's favorites before loading finishes", async() => {
    const { favoritesService } = create(createTaggedPosts("apple"), { userOwnsFavorites: false });

    expect(await favoritesService.actions.remove("1")).toBe(true);
  });

  test("records a favorite removed through its intent", async() => {
    const { favoritesService } = await setup(createTaggedPosts("apple"));

    await favoritesService.actions.remove("1");
    expect(favoritesService.isFavorited("1")).toBe(false);
  });

  test("records a favorite added back through its intent", async() => {
    const { favoritesService } = await setup(createTaggedPosts("apple"));

    await favoritesService.actions.remove("1");
    await favoritesService.actions.add("1");
    expect(favoritesService.isFavorited("1")).toBe(true);
  });

  test("deletes a removed favorite from the local favorites", async() => {
    const { favoritesService, localFavorites } = await setup(createTaggedPosts("apple", "banana"));

    await favoritesService.actions.remove("1");
    await flushMicrotasks();
    expect(await localFavorites.getAll()).toEqual(["2"]);
  });
});
