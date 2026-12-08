export interface BulkDownloadZipNamerConfiguration {
  readonly startedAt: number;
}

const ZIP_NUMBER_DIGITS = 3;

export class BulkDownloadZipNamer {
  private readonly stamp: string;

  constructor(configuration: BulkDownloadZipNamerConfiguration) {
    this.stamp = formatStamp(new Date(configuration.startedAt));
  }

  public name(zipNumber: number): string {
    return `favorites_${this.stamp}_${padNumber(zipNumber, ZIP_NUMBER_DIGITS)}.zip`;
  }
}

function formatStamp(date: Date): string {
  const day = `${date.getFullYear()}-${padNumber(date.getMonth() + 1, 2)}-${padNumber(date.getDate(), 2)}`;
  return `${day}_${padNumber(date.getHours(), 2)}${padNumber(date.getMinutes(), 2)}${padNumber(date.getSeconds(), 2)}`;
}

function padNumber(value: number, digits: number): string {
  return String(value).padStart(digits, "0");
}
