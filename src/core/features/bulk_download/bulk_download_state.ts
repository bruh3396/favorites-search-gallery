import { BulkDownloadTracker } from "@/core/features/bulk_download/tracker/bulk_download_tracker";

type BulkDownloadProgress = ReturnType<BulkDownloadTracker["snapshot"]> & { readonly startedAt: number };

export type BulkDownloadState = BulkDownloadProgress & ({ readonly phase: "running" } | { readonly phase: "completed" } | { readonly phase: "cancelled" });
