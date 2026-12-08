export const TAG_CATEGORY_DEFINITIONS = {
  artist: { label: "Artist", pluralLabel: "Artists" },
  character: { label: "Character", pluralLabel: "Characters" },
  copyright: { label: "Copyright", pluralLabel: "Copyright" },
  metadata: { label: "Metadata", pluralLabel: "Metadata" },
  general: { label: "General", pluralLabel: "General" },
  unknown: { label: "Unknown", pluralLabel: "Unknown" }
} as const satisfies Readonly<Record<string, { readonly label: string; readonly pluralLabel: string }>>;

export type TagCategory = keyof typeof TAG_CATEGORY_DEFINITIONS;

export const TAG_CATEGORIES = Object.keys(TAG_CATEGORY_DEFINITIONS) as readonly TagCategory[];
const tagCategories: ReadonlySet<unknown> = new Set(TAG_CATEGORIES);

export function isTagCategory(value: unknown): value is TagCategory {
  return tagCategories.has(value);
}
