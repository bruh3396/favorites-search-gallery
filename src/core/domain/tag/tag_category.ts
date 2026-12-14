export const TAG_CATEGORIES = ["artist", "character", "copyright", "metadata", "general", "unknown"] as const;

export type TagCategory = (typeof TAG_CATEGORIES)[number];

export const TAG_CATEGORY_DEFINITIONS: Readonly<Record<TagCategory, { readonly label: string; readonly pluralLabel: string }>> = {
  artist: { label: "Artist", pluralLabel: "Artists" },
  character: { label: "Character", pluralLabel: "Characters" },
  copyright: { label: "Copyright", pluralLabel: "Copyright" },
  metadata: { label: "Metadata", pluralLabel: "Metadata" },
  general: { label: "General", pluralLabel: "General" },
  unknown: { label: "Unknown", pluralLabel: "Unknown" }
};

const tagCategories: ReadonlySet<unknown> = new Set(TAG_CATEGORIES);

export function isTagCategory(value: unknown): value is TagCategory {
  return tagCategories.has(value);
}
