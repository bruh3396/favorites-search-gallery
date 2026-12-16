import { MobileFavoritesBulkDownloadDependencies, composeMobileFavoritesBulkDownload } from "@/core/app/favorites/mobile/bulk_download/mobile_favorites_bulk_download_composer";
import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { BottomSheetClass } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { BulkDownloaderState } from "@/core/features/bulk_download/bulk_downloader_state";
import { Favorite } from "@/core/features/favorites/favorite";
import { MOBILE_FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/mobile/mobile_favorites_app_storage_schema";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Signal } from "@/core/utils/reactive/signal";
import { TaggedMediaItem } from "@/core/features/bulk_download/tagged_media_item";
import { buildPostIdQuery } from "@/core/domain/search/syntax/builders/post_id_query_builder";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { createTaggedMediaItem } from "@/core/features/bulk_download/testing/tagged_media_item";
import { render } from "@/core/ui/h/h";

interface Setup {
  root: HTMLElement;
  bulkDownloaderState: Signal<BulkDownloaderState>;
  favoritesLoaded: Milestone;
  matchedFavorites: Signal<readonly Favorite[]>;
  bulkDownloadPreferences: MobileFavoritesBulkDownloadDependencies["bulkDownloadPreferences"];
  download: Mock<(taggedMediaItems: readonly TaggedMediaItem[]) => Promise<void>>;
  searchInNewTab: Mock<(query: string) => string>;
  backStack: MobileFavoritesBulkDownloadDependencies["backStack"];
}

function createFavorite(postId: string, tags: readonly string[] = []): Favorite {
  return {
    id: postId,
    numericId: Number(postId),
    media: { kind: "image", locator: `images/${postId}` },
    isNew: false,
    aspectRatio: undefined,
    ratingBit: 0,
    statusBit: 0,
    tags: new Set(tags),
    getMetric: () => 100
  };
}

function setup(): Setup {
  const { mobileFavorites } = createStoredTree(MOBILE_FAVORITES_APP_STORAGE_SCHEMA.preferences, new MemoryLocalKeyedValues(), ["mobileFavorites"]);
  const bulkDownloadPreferences = mobileFavorites.bulkDownload;
  const bulkDownloaderState = new Signal<BulkDownloaderState>({ phase: "idle" });
  const favoritesLoaded = new Milestone();
  const matchedFavorites = new Signal<readonly Favorite[]>([]);
  const download = vi.fn<(taggedMediaItems: readonly TaggedMediaItem[]) => Promise<void>>(() => Promise.resolve());
  const searchInNewTab = vi.fn<(query: string) => string>(() => "tab");
  const backStack: MobileFavoritesBulkDownloadDependencies["backStack"] = {
    openLayer: vi.fn((open: Signal<boolean>) => {
      open.value = true;
    }),
    back: vi.fn()
  };
  const activeFavoritesSearch = new Signal({ query: new Signal("fox") }) as unknown as
    MobileFavoritesBulkDownloadDependencies["favoritesWorkspace"]["activeFavoritesSearch"];
  const { result: root, dispose } = render(document, () => composeMobileFavoritesBulkDownload({
    bulkDownloader: { state: bulkDownloaderState, download, retry: vi.fn(), cancel: vi.fn(), reset: vi.fn() },
    scheduler: new MemoryScheduler(),
    viewport: new MemoryViewport(),
    favoritesLoaded,
    favoritesWorkspace: { activeFavoritesSearch, matchedFavorites, searchInNewTab },
    bulkDownloadPreferences,
    tagCategoryLookup: tagName => (tagName === "artist_a" ? "artist" : undefined),
    open: new Signal(true),
    backStack
  }));

  document.body.append(root);
  onTestFinished(() => {
    dispose();
    root.remove();
  });
  return { root, bulkDownloaderState, favoritesLoaded, matchedFavorites, bulkDownloadPreferences, download, searchInNewTab, backStack };
}

function findButton(root: HTMLElement, text: string): HTMLButtonElement {
  return [...root.querySelectorAll("button")].find(button => button.textContent!.startsWith(text) || button.getAttribute("aria-label") === text)!;
}

describe("composeMobileFavoritesBulkDownload", () => {
  test("waits for favorites to load, then sums up the active search", () => {
    const { root, favoritesLoaded } = setup();
    const page = root.querySelector<HTMLElement>("section[aria-label='Download']")!;
    const wasWaiting = page.textContent.includes("Waiting for favorites to load");

    favoritesLoaded.reach();
    expect([wasWaiting, page.textContent.includes("Searchfox")]).toEqual([true, true]);
  });

  test("downloads the matched favorites", () => {
    const { root, favoritesLoaded, matchedFavorites, download } = setup();
    const favorites = [createFavorite("1"), createFavorite("2")];

    favoritesLoaded.reach();
    matchedFavorites.value = favorites;
    findButton(root, "Download 2 Files").click();
    expect(download).toHaveBeenCalledExactlyOnceWith(favorites);
  });

  test("previews the first matched favorite's filename", () => {
    const { root, favoritesLoaded, matchedFavorites } = setup();

    favoritesLoaded.reach();
    matchedFavorites.value = [createFavorite("1", ["artist_a"])];
    expect(root.textContent).toContain("artist_a - 1.jpg");
  });

  test("stores the zip capacity picked as a layer, closing the picker", () => {
    const { root, favoritesLoaded, bulkDownloadPreferences, backStack } = setup();

    favoritesLoaded.reach();
    findButton(root, "Files per Zip").click();
    const choices = [...root.querySelectorAll<HTMLElement>("[role='radiogroup'][aria-label='Files per Zip'] [role='radio']")];

    choices.find(choice => choice.textContent === "500")!.click();
    expect([
      choices.map(choice => choice.textContent), bulkDownloadPreferences.zipCapacityFiles.value,
      vi.mocked(backStack.openLayer).mock.calls.length, vi.mocked(backStack.back).mock.calls.length
    ]).toEqual([["100", "250", "500"], 500, 1, 1]);
  });

  test("closes the page from its Back button and the picker from its scrim", () => {
    const { root, backStack } = setup();

    root.querySelector<HTMLElement>("section[aria-label='Download'] button[aria-label='Back']")!.click();
    root.querySelector<HTMLElement>("section[aria-label='Files per Zip']")!.parentElement!.querySelector<HTMLElement>(`.${BottomSheetClass.scrim}`)!.click();
    expect(backStack.back).toHaveBeenCalledTimes(2);
  });

  test("stores the filename categories toggled", () => {
    const { root, favoritesLoaded, bulkDownloadPreferences } = setup();

    favoritesLoaded.reach();
    findButton(root, "Artist").click();
    expect([...bulkDownloadPreferences.filenameCategories.value]).toEqual(["character", "copyright"]);
  });

  test("searches a finished download's failures, leaving the page", () => {
    const { root, favoritesLoaded, bulkDownloaderState, searchInNewTab, backStack } = setup();

    favoritesLoaded.reach();
    bulkDownloaderState.value = {
      phase: "completed", startedAt: 0, mediaItemStatuses: [{ phase: "failed" }], zippedCount: 0,
      failures: [{ taggedMediaItem: createTaggedMediaItem({ id: "7" }), reason: "network" }]
    };
    findButton(root, "Search Failures").click();
    expect([searchInNewTab.mock.calls, vi.mocked(backStack.back).mock.calls.length]).toEqual([[[buildPostIdQuery(["7"])]], 1]);
  });
});
