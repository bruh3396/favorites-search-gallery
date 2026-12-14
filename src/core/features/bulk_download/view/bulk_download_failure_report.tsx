import { BulkDownloadFailure } from "@/core/features/bulk_download/tracker/bulk_download_failure";
import { BulkDownloadFailureReason } from "@/core/features/bulk_download/tracker/bulk_download_failure_reason";
import { Button } from "@/core/ui/components/shared/button/button";
import { h } from "@/core/ui/h/h";

export const BulkDownloadFailureReportClass = {
  root: "fsg-BulkDownloadFailureReport",
  title: "fsg-BulkDownloadFailureReport-title",
  bar: "fsg-BulkDownloadFailureReport-bar",
  segment: "fsg-BulkDownloadFailureReport-segment",
  counts: "fsg-BulkDownloadFailureReport-counts",
  actions: "fsg-BulkDownloadFailureReport-actions"
} as const;

const BULK_DOWNLOAD_FAILURE_REASON_LABELS: Record<BulkDownloadFailureReason, string> = {
  network: "Network",
  server: "Server",
  timeout: "Timeout",
  unexpected: "Unexpected"
};

export interface BulkDownloadFailureReportProps {
  bulkDownloadFailures: readonly BulkDownloadFailure[];
  onRetry: () => void;
  onSearch: () => void;
}

export function BulkDownloadFailureReport({ bulkDownloadFailures, onRetry, onSearch }: BulkDownloadFailureReportProps): HTMLElement {
  if (bulkDownloadFailures.length === 0) {
    return <div className={BulkDownloadFailureReportClass.root}>No failures</div>;
  }
  const reasonCounts = countReasons(bulkDownloadFailures);
  return (
    <div className={BulkDownloadFailureReportClass.root}>
      <div className={BulkDownloadFailureReportClass.title}>{`${bulkDownloadFailures.length} failed`}</div>
      <div className={BulkDownloadFailureReportClass.bar}>
        {reasonCounts.map(([bulkDownloadFailureReason, count]) => {
          const segment = <div className={BulkDownloadFailureReportClass.segment} dataset={{ reason: bulkDownloadFailureReason }} />;

          segment.style.flexGrow = String(count);
          return segment;
        })}
      </div>
      <div className={BulkDownloadFailureReportClass.counts}>
        {reasonCounts.map(([bulkDownloadFailureReason, count]) => (
          <span dataset={{ reason: bulkDownloadFailureReason }}>{`${BULK_DOWNLOAD_FAILURE_REASON_LABELS[bulkDownloadFailureReason]} ${count}`}</span>
        ))}
      </div>
      <div className={BulkDownloadFailureReportClass.actions}>
        <Button label={`Retry ${bulkDownloadFailures.length}`} emphasis="filled" size="large" onClick={onRetry} />
        <Button label="Search Failures" size="large" onClick={onSearch} />
      </div>
    </div>
  );
}

function countReasons(bulkDownloadFailures: readonly BulkDownloadFailure[]): [BulkDownloadFailureReason, number][] {
  const bulkDownloadFailureReasons = Object.keys(BULK_DOWNLOAD_FAILURE_REASON_LABELS) as BulkDownloadFailureReason[];
  return bulkDownloadFailureReasons
    .map((bulkDownloadFailureReason): [BulkDownloadFailureReason, number] => [
      bulkDownloadFailureReason,
      bulkDownloadFailures.filter(bulkDownloadFailure => bulkDownloadFailure.reason === bulkDownloadFailureReason).length
    ])
    .filter(([, count]) => count > 0);
}
