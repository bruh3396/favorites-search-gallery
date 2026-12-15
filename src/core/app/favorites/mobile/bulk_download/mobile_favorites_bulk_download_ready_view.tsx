import { BULK_DOWNLOAD_FILENAME_CATEGORIES, BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { Button } from "@/core/ui/components/shared/button/button";
import { CardRow } from "@/core/ui/components/mobile/card_row/card_row";
import { CardSection } from "@/core/ui/components/mobile/card_section/card_section";
import { MobileSwitch } from "@/core/ui/components/mobile/mobile_switch/mobile_switch";
import { TAG_CATEGORY_DEFINITIONS } from "@/core/domain/tag/tag_category";
import { h } from "@/core/ui/h/h";
import { selectPluralForm } from "@/core/utils/string/string_utilities";

export const MobileFavoritesBulkDownloadReadyViewClass = {
  root: "fsg-MobileFavoritesBulkDownloadReadyView",
  start: "fsg-MobileFavoritesBulkDownloadReadyView-start",
  filenamePreview: "fsg-MobileFavoritesBulkDownloadReadyView-filenamePreview"
} as const;

export interface MobileFavoritesBulkDownloadReadyViewProps {
  query: Readable<string>;
  resultCount: Readable<number>;
  zipCapacityFiles: Readable<number>;
  openZipCapacityPicker: () => void;
  filenameCategories: Readable<ReadonlySet<BulkDownloadFilenameCategory>>;
  onFilenameCategoriesChange: (filenameCategories: ReadonlySet<BulkDownloadFilenameCategory>) => void;
  filenamePreview: Readable<string>;
  onStart: () => void;
}

export function MobileFavoritesBulkDownloadReadyView({
  query, resultCount, zipCapacityFiles, openZipCapacityPicker, filenameCategories, onFilenameCategoriesChange, filenamePreview, onStart
}: MobileFavoritesBulkDownloadReadyViewProps): HTMLElement {
  return (
    <div className={MobileFavoritesBulkDownloadReadyViewClass.root}>
      <CardSection title="Summary">
        <CardRow label="Search" trailingChild={computed(() => query.value || "All Favorites")} />
        <CardRow label="Files" trailingChild={computed(() => resultCount.value.toLocaleString())} />
        <CardRow label="Zips" trailingChild={computed(() => Math.ceil(resultCount.value / zipCapacityFiles.value).toLocaleString())} />
      </CardSection>
      <CardSection title="Options">
        <CardRow label="Files per Zip" trailingChild={computed(() => String(zipCapacityFiles.value))} onClick={openZipCapacityPicker} />
      </CardSection>
      <CardSection title="Filename">
        {BULK_DOWNLOAD_FILENAME_CATEGORIES.map(filenameCategory => {
          const { label } = TAG_CATEGORY_DEFINITIONS[filenameCategory];
          return (
            <CardRow
              label={label}
              trailingChild={(
                <MobileSwitch
                  label={label}
                  value={computed(() => filenameCategories.value.has(filenameCategory))}
                  onValueChange={included => {
                    const changedFilenameCategories = new Set(filenameCategories.peek());

                    if (included) {
                      changedFilenameCategories.add(filenameCategory);
                    } else {
                      changedFilenameCategories.delete(filenameCategory);
                    }
                    onFilenameCategoriesChange(changedFilenameCategories);
                  }}
                />
              )}
            />
          );
        })}
        <div className={MobileFavoritesBulkDownloadReadyViewClass.filenamePreview} hidden={computed(() => filenamePreview.value === "")}>
          {filenamePreview}
        </div>
      </CardSection>
      <Button
        label={computed(() => `Download ${resultCount.value.toLocaleString()} ${selectPluralForm(resultCount.value, { one: "File", other: "Files" })}`)}
        emphasis="filled"
        size="large"
        disabled={computed(() => resultCount.value === 0)}
        className={MobileFavoritesBulkDownloadReadyViewClass.start}
        onClick={onStart}
      />
    </div>
  );
}
