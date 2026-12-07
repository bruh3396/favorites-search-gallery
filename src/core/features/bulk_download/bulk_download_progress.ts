import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";

export class BulkDownloadProgress {
  constructor(private readonly bulkDownloadState: Pick<BulkDownloadState, "mediaItemStatuses" | "zippedCount" | "failures" | "startedAt">) {}

  public get percent(): number {
    const totalCount = this.bulkDownloadState.mediaItemStatuses.length;
    return totalCount === 0 ? 100 : Math.floor(this.settledCount / totalCount * 100);
  }

  private get settledCount(): number {
    return this.bulkDownloadState.zippedCount + this.bulkDownloadState.failures.length;
  }

  public estimateTimeLeft(now: number): number | null {
    const { settledCount } = this;

    if (settledCount === 0) {
      return null;
    }
    const elapsed = Math.max(0, now - this.bulkDownloadState.startedAt);
    return elapsed / settledCount * (this.bulkDownloadState.mediaItemStatuses.length - settledCount);
  }
}
