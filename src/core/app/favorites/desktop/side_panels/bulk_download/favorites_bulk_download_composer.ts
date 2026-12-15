import { BulkDownloadSectionDependencies, composeBulkDownloadSection } from "@/core/features/bulk_download/view/bulk_download_section_composer";
import { BulkDownloadFilenameBuilder } from "@/core/features/bulk_download/filename/bulk_download_filename_builder";
import { BulkDownloadReadyView } from "@/core/features/bulk_download/view/bulk_download_ready_view";
import { BulkDownloader } from "@/core/features/bulk_download/bulk_downloader";
import { EmptyState } from "@/core/ui/components/desktop/empty_state/empty_state";
import { FAVORITES_SIDE_PANEL_DEFINITIONS } from "@/core/app/favorites/desktop/side_panels/favorites_side_panel_definitions";
import { Fact } from "@/core/utils/reactive/fact";
import { FavoritesPreferences } from "@/core/app/favorites/desktop/favorites_preferences";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { SidePanel } from "@/core/ui/components/desktop/side_panel/side_panel";
import { SidePanelContent } from "@/core/ui/components/desktop/side_panel/side_panel_content";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";
import { computed } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

const FILENAME_PREVIEW_EXTENSION = "jpg";

export interface FavoritesBulkDownloadDependencies {
  bulkDownloader: Pick<BulkDownloader, "state" | "download" | "retry" | "cancel" | "reset">;
  scheduler: BulkDownloadSectionDependencies["scheduler"];
  favoritesLoaded: Fact;
  favoritesWorkspace: Pick<FavoritesWorkspace, "matchedFavorites" | "searchInNewTab">;
  bulkDownloadPreferences: FavoritesPreferences["bulkDownload"];
  tagCategoryLookup: TagCategoryLookup;
  viewport: BulkDownloadSectionDependencies["viewport"];
}

export function composeFavoritesBulkDownload(dependencies: FavoritesBulkDownloadDependencies): HTMLElement {
  const { bulkDownloader, scheduler, favoritesLoaded, favoritesWorkspace, bulkDownloadPreferences, tagCategoryLookup, viewport } = dependencies;
  const { matchedFavorites } = favoritesWorkspace;
  const { zipCapacityFiles, filenameCategories } = bulkDownloadPreferences;
  return h(
    SidePanel,
    { title: FAVORITES_SIDE_PANEL_DEFINITIONS.bulkDownload.label },
    h(SidePanelContent, {}, composeBulkDownloadSection({
      bulkDownloader, scheduler, viewport,
      ready: favoritesLoaded,
      renderWaitingView: () => h(EmptyState, { message: computed(() => "Waiting for favorites to load") }),
      renderReadyView: () => h(BulkDownloadReadyView, {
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
      }),
      searchInNewTab: (query): void => {
        favoritesWorkspace.searchInNewTab(query);
      }
    }))
  );
}
