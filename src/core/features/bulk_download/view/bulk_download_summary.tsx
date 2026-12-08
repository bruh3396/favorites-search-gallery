import { Readable } from "@/core/utils/reactive/signal";
import { h } from "@/core/ui/h/h";

export const BulkDownloadSummaryClass = {
  root: "fsg-BulkDownloadSummary"
} as const;

export interface BulkDownloadSummaryProps {
  leading: Readable<string>;
  trailing: Readable<string>;
}

export function BulkDownloadSummary({ leading, trailing }: BulkDownloadSummaryProps): HTMLElement {
  return (
    <div className={BulkDownloadSummaryClass.root}>
      <span>{leading}</span>
      <span>{trailing}</span>
    </div>
  );
}
