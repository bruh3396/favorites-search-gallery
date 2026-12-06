import { BulkDownloadZipNamer } from "@/core/features/bulk_download/bulk_download_zip_namer";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { encodeZip } from "@/core/features/bulk_download/zip_encoder";

export interface BulkDownloadZipWriterConfiguration {
  readonly zipCapacityFiles: number;
  readonly zipCapacityBytes: number;
}

export interface BulkDownloadZipWriterDependencies {
  fileSaver: Pick<FileSaver, "save">;
  bulkDownloadZipNamer: Pick<BulkDownloadZipNamer, "name">;
}

export class BulkDownloadZipWriter {
  private files: File[] = [];
  private byteCount = 0;
  private zipNumber = 1;

  constructor(
    private readonly configuration: BulkDownloadZipWriterConfiguration,
    private readonly dependencies: BulkDownloadZipWriterDependencies
  ) { }

  public write(file: File): number {
    if (this.files.length > 0 && this.byteCount + file.size > this.configuration.zipCapacityBytes) {
      this.close();
    }
    const { zipNumber } = this;

    this.files.push(file);
    this.byteCount += file.size;

    if (this.files.length >= this.configuration.zipCapacityFiles) {
      this.close();
    }
    return zipNumber;
  }

  public close(): void {
    if (this.files.length === 0) {
      return;
    }
    const { files } = this;
    const zipName = this.dependencies.bulkDownloadZipNamer.name(this.zipNumber);

    this.files = [];
    this.byteCount = 0;
    this.zipNumber += 1;
    encodeZip(files)
      .then(zip => this.dependencies.fileSaver.save(zip, zipName))
      .catch(console.error);
  }
}
