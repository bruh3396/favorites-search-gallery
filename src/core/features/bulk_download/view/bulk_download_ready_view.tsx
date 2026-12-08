import { BULK_DOWNLOAD_FILENAME_CATEGORIES, BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { BULK_DOWNLOAD_ZIP_CAPACITIES, BulkDownloadZipCapacity } from "@/core/features/bulk_download/zip/bulk_download_zip_capacity";
import { Readable, computed } from "@/core/utils/reactive/signal";
import { BulkDownloadSummary } from "@/core/features/bulk_download/view/bulk_download_summary";
import { Button } from "@/core/ui/components/button/button";
import { ControlChoice } from "@/core/ui/components/control/control_choice";
import { MultiSelect } from "@/core/ui/components/multi_select/multi_select";
import { Segmented } from "@/core/ui/components/segmented/segmented";
import { SettingGroup } from "@/core/ui/components/setting_group/setting_group";
import { SettingRow } from "@/core/ui/components/setting_row/setting_row";
import { getPluralSuffix } from "@/core/utils/string/string_utilities";
import { h } from "@/core/ui/h/h";

export const BulkDownloadReadyViewClass = {
  root: "fsg-BulkDownloadReadyView",
  filenamePreview: "fsg-BulkDownloadReadyView-filenamePreview"
} as const;

export interface BulkDownloadReadyViewProps {
  resultCount: Readable<number>;
  zipCapacityFiles: Readable<BulkDownloadZipCapacity>;
  onZipCapacityFilesChange: (zipCapacityFiles: BulkDownloadZipCapacity) => void;
  filenameCategories: Readable<ReadonlySet<BulkDownloadFilenameCategory>>;
  onFilenameCategoriesChange: (filenameCategories: ReadonlySet<BulkDownloadFilenameCategory>) => void;
  filenamePreview: Readable<string>;
  onStart: () => void;
}

const ZIP_CAPACITY_CHOICES: readonly ControlChoice<BulkDownloadZipCapacity>[] = BULK_DOWNLOAD_ZIP_CAPACITIES
  .map(zipCapacity => ({ value: zipCapacity, label: String(zipCapacity) }));

const FILENAME_CATEGORY_LABELS: Readonly<Record<BulkDownloadFilenameCategory, string>> = {
  artist: "Artist",
  character: "Character",
  copyright: "Copyright"
};

const FILENAME_CATEGORY_CHOICES: readonly ControlChoice<BulkDownloadFilenameCategory>[] = BULK_DOWNLOAD_FILENAME_CATEGORIES
  .map(filenameCategory => ({ value: filenameCategory, label: FILENAME_CATEGORY_LABELS[filenameCategory] }));

export function BulkDownloadReadyView({
  resultCount, zipCapacityFiles, onZipCapacityFilesChange, filenameCategories, onFilenameCategoriesChange, filenamePreview, onStart
}: BulkDownloadReadyViewProps): HTMLElement {
  return (
    <div className={BulkDownloadReadyViewClass.root}>
      <BulkDownloadSummary
        leading={computed(() => String(resultCount.value))}
        trailing={computed(() => describeZipCount(estimateZipCount(resultCount.value, zipCapacityFiles.value)))}
      />
      <SettingGroup>
        <SettingRow
          label="Files per Zip"
          controlSize="small"
          controlWidth="fill"
          control={(
            <Segmented
              controlChoices={ZIP_CAPACITY_CHOICES}
              value={zipCapacityFiles}
              size="small"
              controlWidth="fill"
              onValueChange={onZipCapacityFilesChange}
            />
          )}
        />
        <SettingRow
          label="Filename"
          controlSize="small"
          controlWidth="fill"
          control={(
            <MultiSelect
              controlChoices={FILENAME_CATEGORY_CHOICES}
              value={computed(() => FILENAME_CATEGORY_CHOICES.map(({ value }) => value).filter(value => filenameCategories.value.has(value)))}
              size="small"
              controlWidth="fill"
              allowsNone
              onValueChange={values => onFilenameCategoriesChange(new Set(values))}
            />
          )}
        />
        <div className={BulkDownloadReadyViewClass.filenamePreview}>{filenamePreview}</div>
      </SettingGroup>
      <Button label="Start" emphasis="filled" size="large" onClick={onStart} />
    </div>
  );
}

function estimateZipCount(resultCount: number, zipCapacityFiles: BulkDownloadZipCapacity): number {
  return Math.ceil(resultCount / zipCapacityFiles);
}

function describeZipCount(zipCount: number): string {
  return `${zipCount} zip${getPluralSuffix(zipCount)}`;
}
