import { BULK_DOWNLOAD_FILENAME_CATEGORIES, BulkDownloadFilenameCategory } from "@/core/features/bulk_download/filename/bulk_download_filename_category";
import { BULK_DOWNLOAD_ZIP_CAPACITIES, BulkDownloadZipCapacity } from "@/core/features/bulk_download/zip/bulk_download_zip_capacity";
import { createOneOfGuard } from "@/core/utils/guard/one_of_guard";
import { createSetCodec } from "@/core/utils/codec/codec";
import { createStoredValueDefinition } from "@/core/utils/storage/stored_value_definition";

export const BULK_DOWNLOAD_PREFERENCES_SCHEMA = {
  zipCapacityFiles: createStoredValueDefinition<BulkDownloadZipCapacity>(250, createOneOfGuard(BULK_DOWNLOAD_ZIP_CAPACITIES)),
  filenameCategories: createStoredValueDefinition<ReadonlySet<BulkDownloadFilenameCategory>>(
    new Set(BULK_DOWNLOAD_FILENAME_CATEGORIES),
    createSetCodec(createOneOfGuard(BULK_DOWNLOAD_FILENAME_CATEGORIES))
  )
};
