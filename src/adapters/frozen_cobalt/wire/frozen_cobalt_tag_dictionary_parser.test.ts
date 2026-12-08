import { describe, expect, test } from "vitest";
import { createFrozenCobaltTagDictionary } from "@/adapters/frozen_cobalt/testing/frozen_cobalt_tag_dictionary";
import { parseFrozenCobaltTagDictionary } from "@/adapters/frozen_cobalt/wire/frozen_cobalt_tag_dictionary_parser";

const TAG_CATEGORY_BY_NAME = new Map([
  ["female", "general"],
  ["artist_name", "artist"],
  ["mortal_kombat", "copyright"],
  ["mileena", "character"],
  ["3d", "metadata"],
  ["pokémon", "copyright"]
] as const);

function corrupt(buffer: ArrayBuffer, offset: number, byte: number): ArrayBuffer {
  const bytes = new Uint8Array(buffer.slice(0));

  bytes[offset] = byte;
  return bytes.buffer;
}

describe("parseFrozenCobaltTagDictionary", () => {
  test("finds each tag's category", () => {
    const findTagCategory = parseFrozenCobaltTagDictionary(createFrozenCobaltTagDictionary(TAG_CATEGORY_BY_NAME, 13));

    expect([...TAG_CATEGORY_BY_NAME.keys()].map(findTagCategory)).toEqual([...TAG_CATEGORY_BY_NAME.values()]);
  });

  test("finds tags whose hashes collide", () => {
    const tagCategoryByName = new Map([["a", "general"], ["e", "artist"], ["i", "character"]] as const);
    const findTagCategory = parseFrozenCobaltTagDictionary(createFrozenCobaltTagDictionary(tagCategoryByName, 4));

    expect(["a", "e", "i", "m"].map(findTagCategory)).toEqual(["general", "artist", "character", undefined]);
  });

  test("finds nothing for a tag it lacks, including a prefix or extension of one it has", () => {
    const findTagCategory = parseFrozenCobaltTagDictionary(createFrozenCobaltTagDictionary(TAG_CATEGORY_BY_NAME, 13));

    expect(["male", "fem", "females", ""].map(findTagCategory)).toEqual([undefined, undefined, undefined, undefined]);
  });

  test("rejects a buffer shorter than its header", () => {
    expect(() => parseFrozenCobaltTagDictionary(new ArrayBuffer(8))).toThrow(expect.objectContaining({ reason: "malformed" }));
  });

  test("rejects a buffer that isn't a tag dictionary", () => {
    const buffer = corrupt(createFrozenCobaltTagDictionary(TAG_CATEGORY_BY_NAME, 13), 0, 0);

    expect(() => parseFrozenCobaltTagDictionary(buffer)).toThrow(expect.objectContaining({ reason: "malformed" }));
  });

  test("rejects another format version", () => {
    const buffer = corrupt(createFrozenCobaltTagDictionary(TAG_CATEGORY_BY_NAME, 13), 4, 1);

    expect(() => parseFrozenCobaltTagDictionary(buffer)).toThrow(expect.objectContaining({ reason: "malformed" }));
  });

  test("rejects an empty dictionary", () => {
    expect(() => parseFrozenCobaltTagDictionary(createFrozenCobaltTagDictionary(new Map()))).toThrow(expect.objectContaining({ reason: "malformed" }));
  });

  test("rejects an unknown category digit", () => {
    const buffer = corrupt(createFrozenCobaltTagDictionary(TAG_CATEGORY_BY_NAME, 13), 16 + (13 * 2), 9);

    expect(() => parseFrozenCobaltTagDictionary(buffer)).toThrow(expect.objectContaining({ reason: "malformed" }));
  });

  test("rejects names that don't match their lengths", () => {
    const buffer = createFrozenCobaltTagDictionary(TAG_CATEGORY_BY_NAME, 13);

    expect(() => parseFrozenCobaltTagDictionary(buffer.slice(0, buffer.byteLength - 1))).toThrow(expect.objectContaining({ reason: "malformed" }));
  });
});
