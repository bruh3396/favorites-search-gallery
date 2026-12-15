import { BulkDownloadDoneView, BulkDownloadDoneViewProps } from "@/core/features/bulk_download/view/bulk_download_done_view";
import { Mosaic, MosaicProps } from "@/core/features/bulk_download/mosaic/mosaic";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { BulkDownloadFailureReport } from "@/core/features/bulk_download/view/bulk_download_failure_report";
import { BulkDownloadFilenameBuilder } from "@/core/features/bulk_download/filename/bulk_download_filename_builder";
import { BulkDownloadMediaItemStatus } from "@/core/features/bulk_download/tracker/bulk_download_media_item_status";
import { BulkDownloadProgress } from "@/core/features/bulk_download/tracker/bulk_download_progress";
import { BulkDownloadReadyView } from "@/core/features/bulk_download/view/bulk_download_ready_view";
import { BulkDownloadRunningView } from "@/core/features/bulk_download/view/bulk_download_running_view";
import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";
import { BulkDownloadSummary } from "@/core/features/bulk_download/view/bulk_download_summary";
import { BulkDownloader } from "@/core/features/bulk_download/bulk_downloader";
import { BulkDownloaderState } from "@/core/features/bulk_download/bulk_downloader_state";
import { EmptyState } from "@/core/ui/components/desktop/empty_state/empty_state";
import { FAVORITES_SIDE_PANEL_DEFINITIONS } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_definitions";
import { Fact } from "@/core/utils/reactive/fact";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MatchedView } from "@/core/ui/components/shared/matched_view/matched_view";
import { Scheduler } from "@/core/utils/time/scheduler";
import { SidePanel } from "@/core/ui/components/desktop/side_panel/side_panel";
import { SidePanelContent } from "@/core/ui/components/desktop/side_panel/side_panel_content";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";
import { buildPostIdQuery } from "@/core/domain/search/syntax/builders/post_id_query_builder";
import { describeTimeLeft } from "@/core/features/bulk_download/view/time_left_describer";
import { h } from "@/core/ui/h/h";
import { onCleanup } from "@/core/utils/reactive/scope";

const FILENAME_PREVIEW_EXTENSION = "jpg";
const MOSAIC_MAX_HEIGHT = 240;
const TIME_LEFT_TICK_INTERVAL = 1_000;
const BULK_DOWNLOAD_TONES: readonly BulkDownloadMediaItemStatus["phase"][] = ["failed", "fetching", "queued", "zipped"];

type BulkDownloadPanelState = { readonly phase: "loading" } | BulkDownloaderState;

const LOADING: BulkDownloadPanelState = { phase: "loading" };

export interface FavoritesBulkDownloadDependencies {
  bulkDownloader: Pick<BulkDownloader, "state" | "download" | "retry" | "cancel" | "reset">;
  scheduler: Pick<Scheduler, "now" | "schedule" | "requestFrame">;
  favoritesLoaded: Fact;
  favoritesWorkspace: Pick<FavoritesWorkspace, "matchedFavorites" | "searchInNewTab">;
  bulkDownloadPreferences: FavoritesPreferences["bulkDownload"];
  tagCategoryLookup: TagCategoryLookup;
  viewport: MosaicProps<BulkDownloadMediaItemStatus["phase"]>["viewport"];
}

export function composeFavoritesBulkDownload(dependencies: FavoritesBulkDownloadDependencies): HTMLElement {
  const { bulkDownloader, scheduler, favoritesLoaded, favoritesWorkspace, bulkDownloadPreferences, tagCategoryLookup, viewport } = dependencies;
  const { matchedFavorites } = favoritesWorkspace;
  const { zipCapacityFiles, filenameCategories } = bulkDownloadPreferences;
  const bulkDownloadPanelState = computed((): BulkDownloadPanelState => (favoritesLoaded.reached ? bulkDownloader.state.value : LOADING));
  const renderReadyView = (): HTMLElement => {
    return h(BulkDownloadReadyView, {
      resultCount: computed(() => matchedFavorites.value.length),
      zipCapacityFiles,
      onZipCapacityFilesChange: changedZipCapacityFiles => zipCapacityFiles.set(changedZipCapacityFiles),
      filenameCategories,
      onFilenameCategoriesChange: changedFilenameCategories => filenameCategories.set(changedFilenameCategories),
      filenamePreview: computed(() => {
        const [firstFavorite] = matchedFavorites.value;
        const bulkDownloadFilenameBuilder = new BulkDownloadFilenameBuilder(
          { bulkDownloadFilenameCategories: filenameCategories.value },
          { tagCategoryLookup }
        );
        return firstFavorite === undefined ? "" : bulkDownloadFilenameBuilder.build(firstFavorite, FILENAME_PREVIEW_EXTENSION);
      }),
      onStart: (): void => {
        void bulkDownloader.download(matchedFavorites.peek());
      }
    });
  };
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
          favoritesWorkspace.searchInNewTab(buildPostIdQuery(bulkDownloadFailures.map(bulkDownloadFailure => bulkDownloadFailure.taggedMediaItem.id)));
        }
      }),
      onRestart: () => bulkDownloader.reset()
    });
  };
  return h(
    SidePanel,
    { title: FAVORITES_SIDE_PANEL_DEFINITIONS.bulkDownload.label },
    h(SidePanelContent, {}, h(MatchedView<BulkDownloadPanelState, "phase">, {
      value: bulkDownloadPanelState,
      tag: "phase",
      renderByTag: {
        loading: () => h(EmptyState, { message: computed(() => "Waiting for favorites to load") }),
        idle: renderReadyView,
        running: renderRunningView,
        completed: renderDoneView,
        cancelled: renderDoneView
      }
    }))
  );
}
