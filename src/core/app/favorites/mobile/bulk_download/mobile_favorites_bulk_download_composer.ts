import { BULK_DOWNLOAD_ZIP_CAPACITIES, BulkDownloadZipCapacity } from "@/core/features/bulk_download/zip/bulk_download_zip_capacity";
import { BulkDownloadSectionDependencies, composeBulkDownloadSection } from "@/core/features/bulk_download/view/bulk_download_section_composer";
import { Readable, Signal, computed } from "@/core/utils/reactive/signal";
import { BackStack } from "@/core/ui/back_stack/back_stack";
import { BottomSheet } from "@/core/ui/components/mobile/bottom_sheet/bottom_sheet";
import { BulkDownloadFilenameBuilder } from "@/core/features/bulk_download/filename/bulk_download_filename_builder";
import { BulkDownloader } from "@/core/features/bulk_download/bulk_downloader";
import { ChoicePicker } from "@/core/ui/components/mobile/choice_picker/choice_picker";
import { Fact } from "@/core/utils/reactive/fact";
import { FavoritesWorkspace } from "@/core/app/favorites/workspace/favorites_workspace";
import { MobileFavoritesBulkDownloadReadyView } from "@/core/app/favorites/mobile/bulk_download/mobile_favorites_bulk_download_ready_view";
import { MobileFavoritesPreferences } from "@/core/app/favorites/mobile/mobile_favorites_preferences";
import { Page } from "@/core/ui/components/mobile/page/page";
import { TagCategoryLookup } from "@/core/domain/tag/tag_category_lookup";
import { h } from "@/core/ui/h/h";

const FILENAME_PREVIEW_EXTENSION = "jpg";
const ZIP_CAPACITY_LABEL = "Files per Zip";

type ZipCapacityChoice = `${BulkDownloadZipCapacity}`;

export interface MobileFavoritesBulkDownloadDependencies {
  bulkDownloader: Pick<BulkDownloader, "state" | "download" | "retry" | "cancel" | "reset">;
  scheduler: BulkDownloadSectionDependencies["scheduler"];
  viewport: BulkDownloadSectionDependencies["viewport"];
  favoritesLoaded: Fact;
  favoritesWorkspace: Pick<FavoritesWorkspace, "activeFavoritesSearch" | "matchedFavorites" | "searchInNewTab">;
  bulkDownloadPreferences: MobileFavoritesPreferences["bulkDownload"];
  tagCategoryLookup: TagCategoryLookup;
  open: Readable<boolean>;
  backStack: Pick<BackStack, "openLayer" | "back">;
}

export function composeMobileFavoritesBulkDownload(dependencies: MobileFavoritesBulkDownloadDependencies): HTMLElement {
  const { bulkDownloader, scheduler, viewport, favoritesLoaded, favoritesWorkspace, bulkDownloadPreferences, tagCategoryLookup } = dependencies;
  const { open, backStack } = dependencies;
  const { matchedFavorites } = favoritesWorkspace;
  const { zipCapacityFiles, filenameCategories } = bulkDownloadPreferences;
  const zipCapacityPickerOpen = new Signal(false);
  return h("div", {}, [
    h(Page, { title: "Download", open, close: () => backStack.back() }, composeBulkDownloadSection({
      bulkDownloader, scheduler, viewport,
      ready: favoritesLoaded,
      renderWaitingView: () => h("p", {}, "Waiting for favorites to load"),
      renderReadyView: () => h(MobileFavoritesBulkDownloadReadyView, {
        query: computed(() => favoritesWorkspace.activeFavoritesSearch.value.query.value),
        resultCount: computed(() => matchedFavorites.value.length),
        zipCapacityFiles,
        openZipCapacityPicker: () => backStack.openLayer(zipCapacityPickerOpen),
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
        backStack.back();
      }
    })),
    h(BottomSheet, {
      label: ZIP_CAPACITY_LABEL, title: ZIP_CAPACITY_LABEL, material: "solid", open: zipCapacityPickerOpen, close: () => backStack.back(), scheduler
    }, h(ChoicePicker<ZipCapacityChoice>, {
      label: ZIP_CAPACITY_LABEL,
      controlChoices: BULK_DOWNLOAD_ZIP_CAPACITIES.map(zipCapacity => ({ value: `${zipCapacity}` as const, label: String(zipCapacity) })),
      value: computed((): ZipCapacityChoice => `${zipCapacityFiles.value}`),
      onValueChange: zipCapacityChoice => {
        zipCapacityFiles.set(BULK_DOWNLOAD_ZIP_CAPACITIES.find(zipCapacity => `${zipCapacity}` === zipCapacityChoice) ?? zipCapacityFiles.peek());
        backStack.back();
      }
    }))
  ]);
}
