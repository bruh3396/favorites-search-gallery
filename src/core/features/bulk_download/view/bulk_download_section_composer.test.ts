import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { BulkDownloadFailure } from "@/core/features/bulk_download/tracker/bulk_download_failure";
import { BulkDownloadMediaItemStatus } from "@/core/features/bulk_download/tracker/bulk_download_media_item_status";
import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { BulkDownloaderState } from "@/core/features/bulk_download/bulk_downloader_state";
import { MemoryScheduler } from "@/adapters/memory/ports/scheduler/memory_scheduler";
import { MemoryViewport } from "@/adapters/memory/ports/viewport/memory_viewport";
import { Milestone } from "@/core/utils/reactive/milestone";
import { Signal } from "@/core/utils/reactive/signal";
import { buildPostIdQuery } from "@/core/domain/search/syntax/builders/post_id_query_builder";
import { composeBulkDownloadSection } from "@/core/features/bulk_download/view/bulk_download_section_composer";
import { createTaggedMediaItem } from "@/core/features/bulk_download/testing/tagged_media_item";
import { render } from "@/core/ui/h/h";

interface Setup {
  element: HTMLElement;
  bulkDownloaderState: Signal<BulkDownloaderState>;
  ready: Milestone;
  scheduler: MemoryScheduler;
  retry: Mock<() => Promise<void>>;
  cancel: Mock<() => void>;
  reset: Mock<() => void>;
  searchInNewTab: Mock<(query: string) => void>;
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

function createView(text: string): HTMLElement {
  const view = document.createElement("div");

  view.textContent = text;
  return view;
}

function setup(): Setup {
  const bulkDownloaderState = new Signal<BulkDownloaderState>({ phase: "idle" });
  const ready = new Milestone();
  const scheduler = new MemoryScheduler();
  const retry = vi.fn<() => Promise<void>>(() => Promise.resolve());
  const cancel = vi.fn<() => void>();
  const reset = vi.fn<() => void>();
  const searchInNewTab = vi.fn<(query: string) => void>();
  const { result: element, dispose } = render(document, () => composeBulkDownloadSection({
    bulkDownloader: { state: bulkDownloaderState, retry, cancel, reset },
    scheduler,
    viewport: new MemoryViewport(),
    ready,
    renderWaitingView: () => createView("Waiting"),
    renderReadyView: () => createView("Ready"),
    searchInNewTab
  }));

  document.body.append(element);
  onTestFinished(() => {
    dispose();
    element.remove();
  });
  return { element, bulkDownloaderState, ready, scheduler, retry, cancel, reset, searchInNewTab };
}

function findButton(element: HTMLElement, label: string): HTMLButtonElement {
  return [...element.querySelectorAll("button")].find(button => button.textContent === label || button.getAttribute("aria-label") === label)!;
}

describe("composeBulkDownloadSection", () => {
  test("shows the waiting view until ready, then the ready view", () => {
    const { element, ready } = setup();
    const waiting = element.textContent;

    ready.reach();
    expect([waiting, element.textContent]).toEqual(["Waiting", "Ready"]);
  });

  test("shows a running download's progress, counting down its time left", () => {
    const { element, ready, bulkDownloaderState, scheduler } = setup();

    ready.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "zipped", zipNumber: 1 }, { phase: "queued" }]);
    const started = element.textContent;

    scheduler.advance(10_000);
    expect([started.includes("50%"), started.includes("~1s"), element.textContent.includes("~10s")]).toEqual([true, true, true]);
  });

  test("says how many posts a mosaic cell stands for", () => {
    const { element, ready, bulkDownloaderState, scheduler } = setup();

    ready.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", Array.from({ length: 120 }, () => ({ phase: "queued" })));
    scheduler.runFrame();
    expect(element.textContent).toContain("1 cell = 2 posts");
  });

  test("returns to the ready view once the downloader clears its state", () => {
    const { element, ready, bulkDownloaderState } = setup();

    ready.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "queued" }]);
    bulkDownloaderState.value = { phase: "idle" };
    expect(element.textContent).toBe("Ready");
  });

  test("cancels a running download on Cancel", () => {
    const { element, ready, bulkDownloaderState, cancel } = setup();

    ready.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "queued" }]);
    findButton(element, "Cancel").click();
    expect(cancel).toHaveBeenCalledOnce();
  });

  test("reports a finished download, retrying or searching its failures", () => {
    const { element, ready, bulkDownloaderState, retry, searchInNewTab } = setup();
    const bulkDownloadFailures: BulkDownloadFailure[] = [
      { taggedMediaItem: createTaggedMediaItem({ id: "7" }), reason: "network" },
      { taggedMediaItem: createTaggedMediaItem({ id: "9" }), reason: "timeout" }
    ];

    ready.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "queued" }, { phase: "fetching" }]);
    bulkDownloaderState.value = createBulkDownloadState("completed", [{ phase: "failed" }, { phase: "failed" }], bulkDownloadFailures);
    findButton(element, "Retry 2").click();
    findButton(element, "Search Failures").click();
    expect([element.textContent.includes("100%"), element.textContent.includes("Done"), retry.mock.calls.length, searchInNewTab.mock.calls])
      .toEqual([true, true, 1, [[buildPostIdQuery(["7", "9"])]]]);
  });

  test("stops counting down once a download leaves running", () => {
    const { ready, bulkDownloaderState, scheduler } = setup();
    const now = vi.spyOn(scheduler, "now");

    ready.reach();
    bulkDownloaderState.value = createBulkDownloadState("running", [{ phase: "queued" }]);
    bulkDownloaderState.value = createBulkDownloadState("cancelled", [{ phase: "queued" }]);
    now.mockClear();
    scheduler.advance(10_000);
    expect(now).not.toHaveBeenCalled();
  });

  test("labels a cancelled download, restarting on Restart", () => {
    const { element, ready, bulkDownloaderState, reset } = setup();

    ready.reach();
    bulkDownloaderState.value = createBulkDownloadState("cancelled", [{ phase: "queued" }]);
    findButton(element, "Restart").click();
    expect([element.textContent.includes("Cancelled"), reset.mock.calls.length]).toEqual([true, 1]);
  });
});
