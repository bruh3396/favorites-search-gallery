export const BULK_DOWNLOAD_ZIP_CAPACITIES = [100, 250, 500] as const;

export type BulkDownloadZipCapacity = typeof BULK_DOWNLOAD_ZIP_CAPACITIES[number];
