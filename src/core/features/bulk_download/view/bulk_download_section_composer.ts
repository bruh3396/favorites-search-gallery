import { BulkDownloadDoneView, BulkDownloadDoneViewProps } from "@/core/features/bulk_download/view/bulk_download_done_view";
import { Mosaic, MosaicProps } from "@/core/features/bulk_download/mosaic/mosaic";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { BulkDownloadFailureReport } from "@/core/features/bulk_download/view/bulk_download_failure_report";
import { BulkDownloadMediaItemStatus } from "@/core/features/bulk_download/tracker/bulk_download_media_item_status";
import { BulkDownloadProgress } from "@/core/features/bulk_download/tracker/bulk_download_progress";
import { BulkDownloadRunningView } from "@/core/features/bulk_download/view/bulk_download_running_view";
import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { BulkDownloadSummary } from "@/core/features/bulk_download/view/bulk_download_summary";
import { BulkDownloader } from "@/core/features/bulk_download/bulk_downloader";
import { BulkDownloaderState } from "@/core/features/bulk_download/bulk_downloader_state";
import { Fact } from "@/core/utils/reactive/fact";
import { MatchedView } from "@/core/ui/components/shared/matched_view/matched_view";
import { Scheduler } from "@/core/utils/time/scheduler";
import { buildPostIdQuery } from "@/core/domain/search/syntax/builders/post_id_query_builder";
import { describeTimeLeft } from "@/core/features/bulk_download/view/time_left_describer";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

const MOSAIC_MAX_HEIGHT = 240;
const TIME_LEFT_TICK_INTERVAL = 1_000;
const BULK_DOWNLOAD_TONES: readonly BulkDownloadMediaItemStatus["phase"][] = ["failed", "fetching", "queued", "zipped"];

type ShownBulkDownloaderState = { readonly phase: "waiting" } | BulkDownloaderState;

const WAITING: ShownBulkDownloaderState = { phase: "waiting" };

export interface BulkDownloadSectionDependencies {
  bulkDownloader: Pick<BulkDownloader, "state" | "retry" | "cancel" | "reset">;
  scheduler: Pick<Scheduler, "now" | "schedule" | "requestFrame">;
  viewport: MosaicProps<BulkDownloadMediaItemStatus["phase"]>["viewport"];
  ready: Fact;
  renderWaitingView: () => HTMLElement;
  renderReadyView: () => HTMLElement;
  searchInNewTab: (query: string) => void;
}

export function composeBulkDownloadSection(dependencies: BulkDownloadSectionDependencies): HTMLElement {
  const { bulkDownloader, scheduler, viewport, ready, renderWaitingView, renderReadyView, searchInNewTab } = dependencies;
  const shownBulkDownloaderState = computed((): ShownBulkDownloaderState => (ready.reached ? bulkDownloader.state.value : WAITING));
  const renderRunningView = (bulkDownloadState: Readable<BulkDownloadState>): HTMLElement => {
    const now = new Signal(scheduler.now());
    const itemsPerCell = new Signal(1);
    const bulkDownloadProgress = computed(() => new BulkDownloadProgress(bulkDownloadState.value));
    let cancelTick = scheduler.schedule(function tick(): void {
      now.value = scheduler.now();
      cancelTick = scheduler.schedule(tick, TIME_LEFT_TICK_INTERVAL);
    }, TIME_LEFT_TICK_INTERVAL);

    onCleanup(() => cancelTick());
    return h(BulkDownloadRunningView, {
      summary: h(BulkDownloadSummary, {
        leading: computed(() => `${bulkDownloadProgress.value.percent}%`),
        trailing: computed(() => describeTimeLeft(bulkDownloadProgress.value.estimateTimeLeft(now.value)))
      }),
      itemsPerCell,
      mosaic: h(Mosaic<BulkDownloadMediaItemStatus["phase"]>, {
        items: computed(() => bulkDownloadState.value.mediaItemStatuses.map(bulkDownloadMediaItemStatus => ({
          tone: bulkDownloadMediaItemStatus.phase,
          band: bulkDownloadMediaItemStatus.phase === "zipped" ? bulkDownloadMediaItemStatus.zipNumber : null
        }))),
        tones: BULK_DOWNLOAD_TONES,
        maxHeight: MOSAIC_MAX_HEIGHT,
        scheduler,
        viewport,
        onItemsPerCellChange: changedItemsPerCell => {
          itemsPerCell.value = changedItemsPerCell;
        }
      }),
      onCancel: () => bulkDownloader.cancel()
    });
  };
  const renderDoneView = (doneBulkDownloadState: Readable<BulkDownloadState & { readonly phase: BulkDownloadDoneViewProps["phase"] }>): HTMLElement => {
    const currentBulkDownloadState = doneBulkDownloadState.peek();
    const bulkDownloadFailures = currentBulkDownloadState.failures;
    return h(BulkDownloadDoneView, {
      percent: new BulkDownloadProgress(currentBulkDownloadState).percent,
      phase: currentBulkDownloadState.phase,
      failureReport: h(BulkDownloadFailureReport, {
        bulkDownloadFailures,
        onRetry: (): void => {
          void bulkDownloader.retry();
        },
        onSearch: (): void => {
          searchInNewTab(buildPostIdQuery(bulkDownloadFailures.map(bulkDownloadFailure => bulkDownloadFailure.taggedMediaItem.id)));
        }
      }),
      onRestart: () => bulkDownloader.reset()
    });
  };
  return h(MatchedView<ShownBulkDownloaderState, "phase">, {
    value: shownBulkDownloaderState,
    tag: "phase",
    renderByTag: {
      waiting: renderWaitingView,
      idle: renderReadyView,
      running: renderRunningView,
      completed: renderDoneView,
      cancelled: renderDoneView
    }
  });
}
