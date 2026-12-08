export const TAG_CATEGORY_DEFINITIONS = {
  artist: { label: "Artist" },
  character: { label: "Character" },
  copyright: { label: "Copyright" },
  metadata: { label: "Metadata" },
  general: { label: "General" },
  unknown: { label: "Unknown" }
} as const satisfies Readonly<Record<string, { readonly label: string }>>;

export type TagCategory = keyof typeof TAG_CATEGORY_DEFINITIONS;

export const TAG_CATEGORIES = Object.keys(TAG_CATEGORY_DEFINITIONS) as readonly TagCategory[];
const tagCategories: ReadonlySet<unknown> = new Set(TAG_CATEGORIES);

export function isTagCategory(value: unknown): value is TagCategory {
  return tagCategories.has(value);
}
