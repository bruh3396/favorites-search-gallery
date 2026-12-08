import { MosaicItem, groupMosaicItems } from "@/core/features/bulk_download/mosaic/mosaic_item";
import { describe, expect, test } from "vitest";

type Tone = "a" | "b" | "c";

const TONES: readonly Tone[] = ["a", "b", "c"];

function createMosaicItems(tones: readonly Tone[], band = 0): MosaicItem<Tone>[] {
  return tones.map(tone => ({ tone, band }));
}

describe("groupMosaicItems", () => {
  test("keeps every item when each cell holds one", () => {
    const mosaicItems = createMosaicItems(["c", "a", "b"]);

    expect(groupMosaicItems(mosaicItems, 1, TONES)).toEqual(mosaicItems);
  });

  test("gives each cell the highest priority tone among its items", () => {
    const mosaicItems = createMosaicItems(["c", "b", "c", "a", "c", "c"]);

    expect(groupMosaicItems(mosaicItems, 2, TONES).map(mosaicItem => mosaicItem.tone)).toEqual(["b", "a", "c"]);
  });

  test("groups a short last run", () => {
    const mosaicItems = createMosaicItems(["c", "c", "c", "b", "c"]);

    expect(groupMosaicItems(mosaicItems, 2, TONES).map(mosaicItem => mosaicItem.tone)).toEqual(["c", "b", "c"]);
  });

  test("takes the band of a group's first item", () => {
    const mosaicItems = [...createMosaicItems(["c", "c", "c"], 0), ...createMosaicItems(["c", "c", "c"], 1)];

    expect(groupMosaicItems(mosaicItems, 4, TONES).map(mosaicItem => mosaicItem.band)).toEqual([0, 1]);
  });

  test("keeps a tone missing from the priority list", () => {
    const mosaicItems = createMosaicItems(["c", "c"]);

    expect(groupMosaicItems(mosaicItems, 2, ["a"]).map(mosaicItem => mosaicItem.tone)).toEqual(["c"]);
  });
});
