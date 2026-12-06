export type BulkDownloadMediaItemStatus =
  | { readonly phase: "queued" }
  | { readonly phase: "fetching" }
  | { readonly phase: "failed" }
  | { readonly phase: "zipped"; readonly zipNumber: number };
