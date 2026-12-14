export const TERM_GROUP_SORT_KEYS = ["count", "name"] as const;

export type TermGroupSortKey = (typeof TERM_GROUP_SORT_KEYS)[number];

export const TERM_GROUP_SORT_KEY_DEFINITIONS: Readonly<Record<TermGroupSortKey, { readonly label: string }>> = {
  count: { label: "Count" },
  name: { label: "Name" }
};
