/* eslint-disable unicorn/numeric-separators-style */
import { describe, expect, test } from "vitest";
import { ZipEncoder } from "@/core/features/bulk_download/zip/zip_encoder";

interface ReadZipFile {
  readonly name: string;
  readonly text: string;
  readonly flags: number;
  readonly method: number;
  readonly crc32: number;
  readonly dosTime: number;
  readonly dosDate: number;
}

async function readZip(zip: Blob): Promise<ReadZipFile[]> {
  const bytes = new Uint8Array(await zip.arrayBuffer());
  const dataView = new DataView(bytes.buffer);
  const endOffset = bytes.length - 22;
  const textDecoder = new TextDecoder();
  const readZipFiles: ReadZipFile[] = [];

  expect(dataView.getUint32(endOffset, true)).toBe(0x06054B50);
  let headerOffset = dataView.getUint32(endOffset + 16, true);

  for (let index = 0; index < dataView.getUint16(endOffset + 10, true); index += 1) {
    expect(dataView.getUint32(headerOffset, true)).toBe(0x02014B50);
    const nameLength = dataView.getUint16(headerOffset + 28, true);
    const size = dataView.getUint32(headerOffset + 24, true);
    const localOffset = dataView.getUint32(headerOffset + 42, true);

    expect(dataView.getUint32(localOffset, true)).toBe(0x04034B50);
    const dataOffset = localOffset + 30 + dataView.getUint16(localOffset + 26, true);

    readZipFiles.push({
      name: textDecoder.decode(bytes.subarray(headerOffset + 46, headerOffset + 46 + nameLength)),
      text: textDecoder.decode(bytes.subarray(dataOffset, dataOffset + size)),
      flags: dataView.getUint16(headerOffset + 8, true),
      method: dataView.getUint16(headerOffset + 10, true),
      crc32: dataView.getUint32(headerOffset + 16, true),
      dosTime: dataView.getUint16(headerOffset + 12, true),
      dosDate: dataView.getUint16(headerOffset + 14, true)
    });
    headerOffset += 46 + nameLength;
  }
  return readZipFiles;
}

async function encodeFiles(files: readonly File[]): Promise<Blob> {
  const zipEncoder = new ZipEncoder();

  for (const file of files) {
    await zipEncoder.add(file);
  }
  return zipEncoder.finish();
}

describe("ZipEncoder", () => {
  describe("add", () => {
    test("stores each file under its name, in the order added", async() => {
      const zip = await encodeFiles([new File(["one"], "1.jpg"), new File(["two"], "2.png")]);

      expect(zip.type).toBe("application/zip");
      expect((await readZip(zip)).map(({ name, text, method }) => ({ name, text, method })))
        .toEqual([{ name: "1.jpg", text: "one", method: 0 }, { name: "2.png", text: "two", method: 0 }]);
    });

    test("flags a name as UTF-8", async() => {
      const [readZipFile] = await readZip(await encodeFiles([new File([""], "pokémon.jpg")]));

      expect(readZipFile.name).toBe("pokémon.jpg");
      expect(readZipFile.flags & 0x0800).toBe(0x0800);
    });

    test("records each file's CRC-32", async() => {
      const [readZipFile] = await readZip(await encodeFiles([new File(["123456789"], "check.txt")]));

      expect(readZipFile.crc32).toBe(0xCBF43926);
    });

    test("records each file's local modification time to two seconds", async() => {
      const lastModified = new Date(2026, 11, 2, 13, 45, 31).getTime();
      const [readZipFile] = await readZip(await encodeFiles([new File([""], "a.jpg", { lastModified })]));

      expect(readZipFile.dosTime).toBe((13 << 11) | (45 << 5) | 15);
      expect(readZipFile.dosDate).toBe((46 << 9) | (12 << 5) | 2);
    });

    test("dates a file modified before 1980 to the start of 1980", async() => {
      const [readZipFile] = await readZip(await encodeFiles([new File([""], "a.jpg", { lastModified: 0 })]));

      expect([readZipFile.dosTime, readZipFile.dosDate]).toEqual([0, (1 << 5) | 1]);
    });

    test("rejects more files than a zip can count", async() => {
      const zipEncoder = new ZipEncoder();

      for (let index = 0; index < 0xFFFF; index += 1) {
        await zipEncoder.add(new File([], "a"));
      }
      await expect(zipEncoder.add(new File([], "a"))).rejects.toThrow(RangeError);
    });

    test("rejects files past 4 GiB", async() => {
      const file = new File([], "huge.mp4");

      Object.defineProperty(file, "size", { value: 2 ** 32 });
      await expect(new ZipEncoder().add(file)).rejects.toThrow(RangeError);
    });
  });

  describe("finish", () => {
    test("writes an empty zip as its end record alone", async() => {
      const zip = new ZipEncoder().finish();

      expect(zip.size).toBe(22);
      expect(await readZip(zip)).toEqual([]);
    });
  });
});
