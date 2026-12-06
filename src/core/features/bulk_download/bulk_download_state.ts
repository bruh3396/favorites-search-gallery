import { BulkDownloadTracker } from "@/core/features/bulk_download/bulk_download_tracker";

type BulkDownloadProgress = ReturnType<BulkDownloadTracker["snapshot"]> & { readonly startedAt: number };

export type BulkDownloadState =
  | BulkDownloadProgress & { readonly phase: "running" }
  | BulkDownloadProgress & { readonly phase: "done"; readonly cancelled: boolean };
