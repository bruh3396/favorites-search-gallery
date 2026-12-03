import { FrozenCobaltTagCategory } from "@/adapters/frozen_cobalt/wire/frozen_cobalt_tag_category";

const TAG_CATEGORIES: readonly FrozenCobaltTagCategory[] = ["general", "artist", "copyright", "character", "metadata"];

export function createFrozenCobaltTagDictionary(tagCategoryByName: ReadonlyMap<string, FrozenCobaltTagCategory>, hashSlotCount = 7): ArrayBuffer {
  const names = [...tagCategoryByName.keys()];
  const hashSlots = new Uint16Array(hashSlotCount);

  names.forEach((name, id) => {
    let slot = [...name].reduce((hash, character) => ((hash * 31) + character.charCodeAt(0)) % hashSlotCount, 0);

    while (hashSlots[slot] !== 0) {
      slot = (slot + 1) % hashSlotCount;
    }
    hashSlots[slot] = id + 1;
  });
  const encodedNames = new TextEncoder().encode(names.join("\n"));
  const bytes = new Uint8Array(16 + (hashSlotCount * 2) + (names.length * 2) + encodedNames.length);
  const header = new DataView(bytes.buffer);

  bytes.set(new TextEncoder().encode("FCTD"), 0);
  header.setUint32(4, 2, true);
  header.setUint32(8, names.length, true);
  header.setUint32(12, hashSlotCount, true);
  bytes.set(new Uint8Array(hashSlots.buffer), 16);
  bytes.set(names.map(name => TAG_CATEGORIES.indexOf(tagCategoryByName.get(name) ?? "general")), 16 + (hashSlotCount * 2));
  bytes.set(names.map(name => name.length), 16 + (hashSlotCount * 2) + names.length);
  bytes.set(encodedNames, 16 + (hashSlotCount * 2) + (names.length * 2));
  return bytes.buffer;
}
