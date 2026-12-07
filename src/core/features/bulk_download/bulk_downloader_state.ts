import { BulkDownloadState } from "@/core/features/bulk_download/bulk_download_state";

export type BulkDownloaderState = { readonly phase: "idle" } | BulkDownloadState;
