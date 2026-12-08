import { BulkDownloadZipNamer } from "@/core/features/bulk_download/zip/bulk_download_zip_namer";
import { FileSaver } from "@/core/boundary/ports/file_saver/file_saver";
import { ZipEncoder } from "@/core/features/bulk_download/zip/zip_encoder";

export interface BulkDownloadZipWriterConfiguration {
  readonly zipCapacityFiles: number;
  readonly zipCapacityBytes: number;
}

export interface BulkDownloadZipWriterDependencies {
  fileSaver: Pick<FileSaver, "save">;
  bulkDownloadZipNamer: Pick<BulkDownloadZipNamer, "name">;
}

export class BulkDownloadZipWriter {
  private zipEncoder = new ZipEncoder();
  private encoding: Promise<void> = Promise.resolve();
  private fileCount = 0;
  private byteCount = 0;
  private zipNumber = 1;

  constructor(
    private readonly configuration: BulkDownloadZipWriterConfiguration,
    private readonly dependencies: BulkDownloadZipWriterDependencies
  ) { }

  public write(file: File): number {
    if (this.fileCount > 0 && this.byteCount + file.size > this.configuration.zipCapacityBytes) {
      this.close();
    }
    const { zipNumber, zipEncoder } = this;

    this.encoding = this.encoding.then(() => zipEncoder.add(file));
    this.fileCount += 1;
    this.byteCount += file.size;

    if (this.fileCount >= this.configuration.zipCapacityFiles) {
      this.close();
    }
    return zipNumber;
  }

  public close(): void {
    if (this.fileCount === 0) {
      return;
    }
    const { zipEncoder, encoding } = this;
    const zipName = this.dependencies.bulkDownloadZipNamer.name(this.zipNumber);

    this.zipEncoder = new ZipEncoder();
    this.encoding = Promise.resolve();
    this.fileCount = 0;
    this.byteCount = 0;
    this.zipNumber += 1;
    encoding
      .then(() => this.dependencies.fileSaver.save(zipEncoder.finish(), zipName))
      .catch(console.error);
  }
}
