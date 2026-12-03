import { TagDictionary } from "@/core/domain/tag/tag_dictionary";

const RESTORABLE_CHARACTERS = Array.from({ length: 0x7E - 0x21 + 1 }, (_, index) => String.fromCharCode(0x21 + index));

export function repairScrapedTags(tags: string, tagDictionary: TagDictionary): string {
  const tagNames = tags.split(" ");
  const lastIndex = tagNames.length - 1;
  return tagNames.map((tagName, index) => {
    if (index === 0) {
      return restoreTagName(tagName, character => character + tagName, tagDictionary);
    }
    return index === lastIndex ? restoreTagName(tagName, character => tagName + character, tagDictionary) : tagName;
  }).join(" ");
}

function restoreTagName(truncatedName: string, extend: (character: string) => string, tagDictionary: TagDictionary): string {
  if (truncatedName === "" || tagDictionary(truncatedName) !== undefined) {
    return truncatedName;
  }
  let restoredName: string | undefined;

  for (const character of RESTORABLE_CHARACTERS) {
    const extendedName = extend(character);

    if (tagDictionary(extendedName) === undefined) {
      continue;
    }

    if (restoredName !== undefined) {
      return truncatedName;
    }
    restoredName = extendedName;
  }
  return restoredName ?? truncatedName;
}
