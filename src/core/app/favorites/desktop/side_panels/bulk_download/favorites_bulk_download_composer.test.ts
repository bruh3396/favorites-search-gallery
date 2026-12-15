import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { BulkDownloadFailure } from "@/core/features/bulk_download/tracker/bulk_download_failure";
import { BulkDownloadMediaItemStatus } from "@/core/features/bulk_download/tracker/bulk_download_media_item_status";
import { BulkDownloadReadyViewClass } from "@/core/features/bulk_download/view/bulk_download_ready_view";
import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { BulkDownloaderState } from "@/core/features/bulk_download/bulk_downloader_state";
import { FAVORITES_APP_STORAGE_SCHEMA } from "@/core/app/favorites/desktop/favorites_app_storage_schema";
import { Favorite } from "@/core/features/favorites/favorite";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { MemoryLocalKeyedValues } from "@/adapters/memory/ports/local_keyed_values/memory_local_keyed_values";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Signal } from "@/core/utils/reactive/signal";
import { TaggedMediaItem } from "@/core/features/bulk_download/tagged_media_item";
import { buildPostIdQuery } from "@/core/domain/search/syntax/builders/post_id_query_builder";
import { composeFavoritesBulkDownload } from "@/core/app/favorites/desktop/side_panels/bulk_download/favorites_bulk_download_composer";
import { createStoredTree } from "@/core/utils/storage/stored_tree";
import { createTaggedMediaItem } from "@/core/features/bulk_download/testing/tagged_media_item";
import { render } from "@/core/ui/h/h";

interface Setup {
  element: HTMLElement;
  bulkDownloaderState: Signal<BulkDownloaderState>;
  favoritesLoaded: Milestone;
  matchedFavorites: Signal<readonly Favorite[]>;
  bulkDownloadPreferences: FavoritesPreferences["bulkDownload"];
  scheduler: MemoryScheduler;
  download: Mock<(taggedMediaItems: readonly TaggedMediaItem[]) => Promise<void>>;
  retry: Mock<() => Promise<void>>;
  cancel: Mock<() => void>;
  reset: Mock<() => void>;
  searchInNewTab: Mock<(query: string) => string>;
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

function createBulkDownloadState(
  phase: BulkDownloadState["phase"],
  bulkDownloadMediaItemStatuses: readonly BulkDownloadMediaItemStatus[],
  bulkDownloadFailures: readonly BulkDownloadFailure[] = []
): BulkDownloadState {
  return {
    phase,
    startedAt: 0,
    mediaItemStatuses: bulkDownloadMediaItemStatuses,
    zippedCount: bulkDownloadMediaItemStatuses.filter(bulkDownloadMediaItemStatus => bulkDownloadMediaItemStatus.phase === "zipped").length,
    failures: bulkDownloadFailures
  };
}

function setup(): Setup {
  const localKeyedValues = new MemoryLocalKeyedValues();
  const { favorites: favoritesPreferences } = createStoredTree(FAVORITES_APP_STORAGE_SCHEMA.preferences, localKeyedValues, ["favorites"]);
  const bulkDownloadPreferences = favoritesPreferences.bulkDownload;
  const bulkDownloaderState = new Signal<BulkDownloaderState>({ phase: "idle" });
  const favoritesLoaded = new Milestone();
  const matchedFavorites = new Signal<readonly Favorite[]>([]);
  const scheduler = new MemoryScheduler();
  const download = vi.fn<(taggedMediaItems: readonly TaggedMediaItem[]) => Promise<void>>(() => Promise.resolve());
  const retry = vi.fn<() => Promise<void>>(() => Promise.resolve());
  const cancel = vi.fn<() => void>();
  const reset = vi.fn<() => void>();
  const searchInNewTab = vi.fn<(query: string) => string>(() => "tab");
  const { result: element, dispose } = render(document, () => composeFavoritesBulkDownload({
    bulkDownloader: { state: bulkDownloaderState, download, retry, cancel, reset },
    scheduler,
    favoritesLoaded,
    favoritesWorkspace: { matchedFavorites, searchInNewTab },
    bulkDownloadPreferences,
    tagCategoryLookup: tagName => (tagName === "artist_a" ? "artist" : undefined),
    viewport: new MemoryViewport()
  }));

  document.body.append(element);
  onTestFinished(() => {
    dispose();
    element.remove();
  });
  return {
    element, bulkDownloaderState, favoritesLoaded, matchedFavorites, bulkDownloadPreferences, scheduler, download, retry, cancel, reset, searchInNewTab
  };
}

function findButton(element: HTMLElement, label: string): HTMLButtonElement {
  return [...element.querySelectorAll("button")].find(button => button.textContent === label || button.getAttribute("aria-label") === label)!;
}

function readFilenamePreview(element: HTMLElement): string {
  return element.querySelector(`.${BulkDownloadReadyViewClass.filenamePreview}`)!.textContent;
}

describe("composeFavoritesBulkDownload", () => {
  test("waits for favorites to load before offering a download", () => {
    const { element, favoritesLoaded } = setup();
    const waiting = element.textContent;

    favoritesLoaded.reach();
    expect([waiting.includes("Waiting for favorites to load"), findButton(element, "Start") === undefined]).toEqual([true, false]);
  });

  test("downloads the matched favorites on Start", () => {
    const { element, favoritesLoaded, matchedFavorites, download } = setup();
    const favorites = [createFavorite("1"), createFavorite("2")];

    favoritesLoaded.reach();
    matchedFavorites.value = favorites;
    findButton(element, "Start").click();
    expect(download).toHaveBeenCalledExactlyOnceWith(favorites);
  });

  test("previews the first matched favorite's filename from the chosen categories", () => {
    const { element, favoritesLoaded, matchedFavorites } = setup();

    favoritesLoaded.reach();
    const emptyPreview = readFilenamePreview(element);

    matchedFavorites.value = [createFavorite("1", ["artist_a", "other"]), createFavorite("2")];
    expect([emptyPreview, readFilenamePreview(element)]).toEqual(["", "artist_a - 1.jpg"]);
  });

  test("stores the zip size and filename categories chosen", () => {
    const { element, favoritesLoaded, bulkDownloadPreferences } = setup();

    favoritesLoaded.reach();
    findButton(element, "500").click();
    findButton(element, "Artist").click();
    expect([bulkDownloadPreferences.zipCapacityFiles.value, [...bulkDownloadPreferences.filenameCategories.value]])
      .toEqual([500, ["character", "copyright"]]);
  });

  test("shows a running download's progress, counting down its time left", () => {
    const { element, favoritesLoaded, bulkDownloaderState, scheduler } = setup();

    favoritesLoaded.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "zipped", zipNumber: 1 }, { phase: "queued" }]);
    const started = element.textContent;

    scheduler.advance(10_000);
    expect([started.includes("50%"), started.includes("~1s"), element.textContent.includes("~10s")]).toEqual([true, true, true]);
  });

  test("says how many posts a mosaic cell stands for", () => {
    const { element, favoritesLoaded, bulkDownloaderState, scheduler } = setup();

    favoritesLoaded.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", Array.from({ length: 120 }, () => ({ phase: "queued" })));
    scheduler.runFrame();
    expect(element.textContent).toContain("1 cell = 2 posts");
  });

  test("offers a new download once the downloader clears its state", () => {
    const { element, favoritesLoaded, bulkDownloaderState } = setup();

    favoritesLoaded.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "queued" }]);
    bulkDownloaderState.value = { phase: "idle" };
    expect(findButton(element, "Start")).toBeDefined();
  });

  test("cancels a running download on Cancel", () => {
    const { element, favoritesLoaded, bulkDownloaderState, cancel } = setup();

    favoritesLoaded.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "queued" }]);
    findButton(element, "Cancel").click();
    expect(cancel).toHaveBeenCalledOnce();
  });

  test("reports a finished download, retrying or searching its failures", () => {
    const { element, favoritesLoaded, bulkDownloaderState, retry, searchInNewTab } = setup();
    const bulkDownloadFailures: BulkDownloadFailure[] = [
      { taggedMediaItem: createTaggedMediaItem({ id: "7" }), reason: "network" },
      { taggedMediaItem: createTaggedMediaItem({ id: "9" }), reason: "timeout" }
    ];

    favoritesLoaded.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "queued" }, { phase: "fetching" }]);
    bulkDownloaderState.value = createBulkDownloadState("completed", [{ phase: "failed" }, { phase: "failed" }], bulkDownloadFailures);
    findButton(element, "Retry 2").click();
    findButton(element, "Search Failures").click();
    expect([element.textContent.includes("100%"), element.textContent.includes("Done"), retry.mock.calls.length, searchInNewTab.mock.calls])
      .toEqual([true, true, 1, [[buildPostIdQuery(["7", "9"])]]]);
  });

  test("stops counting down once a download leaves running", () => {
    const { favoritesLoaded, bulkDownloaderState, scheduler } = setup();
    const now = vi.spyOn(scheduler, "now");

    favoritesLoaded.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "queued" }]);
    bulkDownloaderState.value = createBulkDownloadState("cancelled", [{ phase: "queued" }]);
    now.mockClear();
    scheduler.advance(10_000);
    expect(now).not.toHaveBeenCalled();
  });

  test("labels a cancelled download, restarting on Restart", () => {
    const { element, favoritesLoaded, bulkDownloaderState, reset } = setup();

    favoritesLoaded.reach();
    bulkDownloaderState.value = createBulkDownloadState("cancelled", [{ phase: "queued" }]);
    findButton(element, "Restart").click();
    expect([element.textContent.includes("Cancelled"), reset.mock.calls.length]).toEqual([true, 1]);
  });
});
