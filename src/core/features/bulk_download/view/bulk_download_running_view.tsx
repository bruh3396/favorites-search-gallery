import { Readable, computed } from "@/core/utils/reactive/signal";
import { Button } from "@/core/ui/components/shared/button/button";
import { describeCount } from "@/core/utils/string/string_utilities";
import { h } from "@/core/ui/h/h";

export const BulkDownloadRunningViewClass = {
  root: "fsg-BulkDownloadRunningView",
  progress: "fsg-BulkDownloadRunningView-progress",
  caption: "fsg-BulkDownloadRunningView-caption"
} as const;

export interface BulkDownloadRunningViewProps {
  summary: HTMLElement;
  itemsPerCell: Readable<number>;
  mosaic: HTMLElement;
  onCancel: () => void;
}

export function BulkDownloadRunningView({ summary, itemsPerCell, mosaic, onCancel }: BulkDownloadRunningViewProps): HTMLElement {
  return (
    <div className={BulkDownloadRunningViewClass.root}>
      {summary}
      <div className={BulkDownloadRunningViewClass.progress}>
        {mosaic}
        <div className={BulkDownloadRunningViewClass.caption}>
          <span>Bands are zips</span>
          <span>{computed(() => `1 cell = ${describeCount(itemsPerCell.value, { one: "post", other: "posts" })}`)}</span>
        </div>
      </div>
      <Button label="Cancel" size="large" onClick={onCancel} />
    </div>
  );
}
