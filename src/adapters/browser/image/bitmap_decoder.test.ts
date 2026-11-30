import { Mock, describe, expect, onTestFinished, test, vi } from "vitest";
import { DecodeTarget } from "@/core/boundary/ports/remote_media/decode_target";
import { decodeBitmap } from "@/adapters/browser/image/bitmap_decoder";

const TARGET_SIZE = { width: 100, height: 100 };
const CONTAIN_DECODE_TARGET: DecodeTarget = { size: TARGET_SIZE, objectFit: "contain", resizeQuality: "high" };
const COVER_DECODE_TARGET: DecodeTarget = { size: TARGET_SIZE, objectFit: "cover", resizeQuality: "low" };

function createBitmap(width: number, height: number): ImageBitmap {
  return { width, height, close: vi.fn() } as unknown as ImageBitmap;
}

function stubCreateImageBitmap(...bitmaps: ImageBitmap[]): Mock<(...args: unknown[]) => Promise<ImageBitmap>> {
  const createImageBitmap: Mock<(...args: unknown[]) => Promise<ImageBitmap>> = vi.fn(() => Promise.resolve(bitmaps[createImageBitmap.mock.calls.length - 1]!));

  vi.stubGlobal("createImageBitmap", createImageBitmap);
  onTestFinished(() => {
    vi.unstubAllGlobals();
  });
  return createImageBitmap;
}

describe("decodeBitmap", () => {
  test("shrinks the image to fit inside the box at the quality asked for, then releases the full one", async() => {
    const fullBitmap = createBitmap(1_000, 2_000);
    const fittedBitmap = createBitmap(50, 100);
    const source = new Blob(["image bytes"]);
    const createImageBitmap = stubCreateImageBitmap(fullBitmap, fittedBitmap);

    expect(await decodeBitmap(source, CONTAIN_DECODE_TARGET)).toEqual({ bitmap: fittedBitmap, intrinsicSize: { width: 1_000, height: 2_000 } });
    expect(createImageBitmap.mock.calls).toEqual([[source], [fullBitmap, 0, 0, 1_000, 2_000, { resizeWidth: 50, resizeHeight: 100, resizeQuality: "high" }]]);
    expect(fullBitmap.close).toHaveBeenCalledOnce();
  });

  test("crops the center to the box's shape before shrinking to cover it", async() => {
    const fullBitmap = createBitmap(1_000, 2_000);
    const createImageBitmap = stubCreateImageBitmap(fullBitmap, createBitmap(100, 100));

    await decodeBitmap(new Blob(), COVER_DECODE_TARGET);
    expect(createImageBitmap).toHaveBeenLastCalledWith(fullBitmap, 0, 500, 1_000, 1_000, { resizeWidth: 100, resizeHeight: 100, resizeQuality: "low" });
  });

  test("never enlarges an image smaller than the box", async() => {
    const fullBitmap = createBitmap(50, 50);
    const createImageBitmap = stubCreateImageBitmap(fullBitmap);

    expect(await decodeBitmap(new Blob(), CONTAIN_DECODE_TARGET)).toEqual({ bitmap: fullBitmap, intrinsicSize: { width: 50, height: 50 } });
    expect(createImageBitmap).toHaveBeenCalledOnce();
  });

  test("releases the full image when shrinking it fails", async() => {
    const fullBitmap = createBitmap(1_000, 1_000);
    const createImageBitmap = stubCreateImageBitmap(fullBitmap);

    createImageBitmap.mockResolvedValueOnce(fullBitmap).mockRejectedValueOnce(new Error("out of memory"));
    await expect(decodeBitmap(new Blob(), CONTAIN_DECODE_TARGET)).rejects.toThrow("out of memory");
    expect(fullBitmap.close).toHaveBeenCalledOnce();
  });
});
