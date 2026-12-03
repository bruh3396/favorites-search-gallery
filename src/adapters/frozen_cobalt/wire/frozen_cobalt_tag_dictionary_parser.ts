import { FrozenCobaltError } from "@/adapters/frozen_cobalt/client/frozen_cobalt_error";
import { FrozenCobaltTagCategory } from "@/adapters/frozen_cobalt/wire/frozen_cobalt_tag_category";

const TAG_DICTIONARY_MAGIC = 0x46_43_54_44;
const TAG_DICTIONARY_FORMAT_VERSION = 2;
const TAG_DICTIONARY_HEADER_LENGTH = 16;
const TAG_CATEGORY_BY_DIGIT: readonly FrozenCobaltTagCategory[] = ["general", "artist", "copyright", "character", "metadata"];
const TAG_NAME_HASH_BASE = 31;
const TAG_NAME_SEPARATOR_LENGTH = 1;

export function parseFrozenCobaltTagDictionary(buffer: ArrayBuffer): (tagName: string) => FrozenCobaltTagCategory | undefined {
  if (buffer.byteLength < TAG_DICTIONARY_HEADER_LENGTH) {
    throw new FrozenCobaltError("malformed");
  }
  const header = new DataView(buffer, 0, TAG_DICTIONARY_HEADER_LENGTH);
  const tagCount = header.getUint32(8, true);
  const hashSlotCount = header.getUint32(12, true);
  const categoriesStart = TAG_DICTIONARY_HEADER_LENGTH + (hashSlotCount * Uint16Array.BYTES_PER_ELEMENT);
  const nameLengthsStart = categoriesStart + tagCount;
  const namesStart = nameLengthsStart + tagCount;
  const headerValid = header.getUint32(0) === TAG_DICTIONARY_MAGIC && header.getUint32(4, true) === TAG_DICTIONARY_FORMAT_VERSION;

  if (!headerValid || tagCount === 0 || hashSlotCount <= tagCount || buffer.byteLength < namesStart) {
    throw new FrozenCobaltError("malformed");
  }
  const hashSlots = new Uint16Array(buffer, TAG_DICTIONARY_HEADER_LENGTH, hashSlotCount);
  const categories = new Uint8Array(buffer, categoriesStart, tagCount);
  const nameLengths = new Uint8Array(buffer, nameLengthsStart, tagCount);
  const names = new TextDecoder().decode(new Uint8Array(buffer, namesStart));
  const nameOffsets = new Uint32Array(tagCount);

  for (let id = 0; id < tagCount; id += 1) {
    if (categories[id] >= TAG_CATEGORY_BY_DIGIT.length || nameLengths[id] === 0) {
      throw new FrozenCobaltError("malformed");
    }

    if (id > 0) {
      nameOffsets[id] = nameOffsets[id - 1] + nameLengths[id - 1] + TAG_NAME_SEPARATOR_LENGTH;
    }
  }

  if (nameOffsets[tagCount - 1] + nameLengths[tagCount - 1] !== names.length) {
    throw new FrozenCobaltError("malformed");
  }
  return tagName => {
    for (let slot = hashTagName(tagName, hashSlotCount); hashSlots[slot] !== 0; slot = (slot + 1) % hashSlotCount) {
      const id = hashSlots[slot] - 1;

      if (nameLengths[id] === tagName.length && names.startsWith(tagName, nameOffsets[id])) {
        return TAG_CATEGORY_BY_DIGIT[categories[id]];
      }
    }
    return undefined;
  };
}

function hashTagName(tagName: string, hashSlotCount: number): number {
  let hash = 0;

  for (let index = 0; index < tagName.length; index += 1) {
    hash = ((hash * TAG_NAME_HASH_BASE) + tagName.charCodeAt(index)) % hashSlotCount;
  }
  return hash;
}
