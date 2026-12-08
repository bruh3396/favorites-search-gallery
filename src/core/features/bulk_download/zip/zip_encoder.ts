/* eslint-disable unicorn/numeric-separators-style */
const LOCAL_FILE_HEADER_SIGNATURE = 0x04034B50;
const CENTRAL_DIRECTORY_HEADER_SIGNATURE = 0x02014B50;
const END_OF_CENTRAL_DIRECTORY_SIGNATURE = 0x06054B50;
const LOCAL_FILE_HEADER_LENGTH = 30;
const CENTRAL_DIRECTORY_HEADER_LENGTH = 46;
const END_OF_CENTRAL_DIRECTORY_LENGTH = 22;
const ZIP_VERSION = 20;
const UTF8_NAME_FLAG = 0x0800;
const STORED_METHOD = 0;
const MAX_FILE_COUNT = 0xFFFF;
const MAX_OFFSET = 0xFFFFFFFF;
const CRC32_TABLE: readonly number[] = Array.from({ length: 256 }, (_, index) => {
  let crc = index;

  for (let bit = 0; bit < 8; bit += 1) {
    crc = (crc & 1) === 1 ? 0xEDB88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return crc >>> 0;
});

interface ZippedFile {
  readonly encodedName: Uint8Array<ArrayBuffer>;
  readonly crc32: number;
  readonly size: number;
  readonly dosTime: number;
  readonly dosDate: number;
  readonly offset: number;
}

export class ZipEncoder {
  private readonly textEncoder = new TextEncoder();
  private readonly blobParts: BlobPart[] = [];
  private readonly centralDirectoryHeaders: Uint8Array<ArrayBuffer>[] = [];
  private offset = 0;
  private fileCount = 0;

  public async add(file: File): Promise<void> {
    if (this.fileCount >= MAX_FILE_COUNT) {
      throw new RangeError(`A zip holds at most ${MAX_FILE_COUNT} files`);
    }
    const zippedFile: ZippedFile = {
      encodedName: this.textEncoder.encode(file.name),
      crc32: computeCrc32(new Uint8Array(await file.arrayBuffer())),
      size: file.size,
      ...encodeDosDateTime(file.lastModified),
      offset: this.offset
    };
    const localFileHeader = writeLocalFileHeader(zippedFile);
    const offset = this.offset + localFileHeader.length + file.size;

    if (offset > MAX_OFFSET) {
      throw new RangeError("A zip holds at most 4 GiB");
    }
    this.blobParts.push(localFileHeader, file);
    this.centralDirectoryHeaders.push(writeCentralDirectoryHeader(zippedFile));
    this.offset = offset;
    this.fileCount += 1;
  }

  public finish(): Blob {
    const centralDirectoryLength = this.centralDirectoryHeaders.reduce((length, centralDirectoryHeader) => length + centralDirectoryHeader.length, 0);
    const endOfCentralDirectory = writeEndOfCentralDirectory(this.fileCount, centralDirectoryLength, this.offset);
    return new Blob([...this.blobParts, ...this.centralDirectoryHeaders, endOfCentralDirectory], { type: "application/zip" });
  }
}

function writeLocalFileHeader(zippedFile: ZippedFile): Uint8Array<ArrayBuffer> {
  const localFileHeader = new Uint8Array(LOCAL_FILE_HEADER_LENGTH + zippedFile.encodedName.length);
  const dataView = new DataView(localFileHeader.buffer);

  dataView.setUint32(0, LOCAL_FILE_HEADER_SIGNATURE, true);
  writeSharedFields(dataView, 4, zippedFile);
  localFileHeader.set(zippedFile.encodedName, LOCAL_FILE_HEADER_LENGTH);
  return localFileHeader;
}

function writeCentralDirectoryHeader(zippedFile: ZippedFile): Uint8Array<ArrayBuffer> {
  const centralDirectoryHeader = new Uint8Array(CENTRAL_DIRECTORY_HEADER_LENGTH + zippedFile.encodedName.length);
  const dataView = new DataView(centralDirectoryHeader.buffer);

  dataView.setUint32(0, CENTRAL_DIRECTORY_HEADER_SIGNATURE, true);
  dataView.setUint16(4, ZIP_VERSION, true);
  writeSharedFields(dataView, 6, zippedFile);
  dataView.setUint32(42, zippedFile.offset, true);
  centralDirectoryHeader.set(zippedFile.encodedName, CENTRAL_DIRECTORY_HEADER_LENGTH);
  return centralDirectoryHeader;
}

function writeSharedFields(dataView: DataView, start: number, zippedFile: ZippedFile): void {
  dataView.setUint16(start, ZIP_VERSION, true);
  dataView.setUint16(start + 2, UTF8_NAME_FLAG, true);
  dataView.setUint16(start + 4, STORED_METHOD, true);
  dataView.setUint16(start + 6, zippedFile.dosTime, true);
  dataView.setUint16(start + 8, zippedFile.dosDate, true);
  dataView.setUint32(start + 10, zippedFile.crc32, true);
  dataView.setUint32(start + 14, zippedFile.size, true);
  dataView.setUint32(start + 18, zippedFile.size, true);
  dataView.setUint16(start + 22, zippedFile.encodedName.length, true);
}

function writeEndOfCentralDirectory(fileCount: number, centralDirectoryLength: number, centralDirectoryOffset: number): Uint8Array<ArrayBuffer> {
  const endOfCentralDirectory = new Uint8Array(END_OF_CENTRAL_DIRECTORY_LENGTH);
  const dataView = new DataView(endOfCentralDirectory.buffer);

  dataView.setUint32(0, END_OF_CENTRAL_DIRECTORY_SIGNATURE, true);
  dataView.setUint16(8, fileCount, true);
  dataView.setUint16(10, fileCount, true);
  dataView.setUint32(12, centralDirectoryLength, true);
  dataView.setUint32(16, centralDirectoryOffset, true);
  return endOfCentralDirectory;
}

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xFFFFFFFF;

  for (let index = 0; index < bytes.length; index += 1) {
    crc = CRC32_TABLE[(crc ^ bytes[index]) & 0xFF] ^ (crc >>> 8);
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function encodeDosDateTime(lastModified: number): Pick<ZippedFile, "dosTime" | "dosDate"> {
  const date = new Date(lastModified);

  if (date.getFullYear() < 1980) {
    return { dosTime: 0, dosDate: (1 << 5) | 1 };
  }
  return {
    dosTime: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    dosDate: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  };
}
